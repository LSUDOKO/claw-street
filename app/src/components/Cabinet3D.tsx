"use client";
// The cabinet in three.js. World mapping is 1:1 with on-chain grid units:
// world x = (x - 500) / 100, world z = (500 - z) / 100, capsule radius = radius / 100.
// The floor leans live with SOL, the back wall is the quote board, and the ring under the claw fills with grip.
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { type Cabinet, NO_TURN, SEALED, SYMBOLS } from "@/lib/chain";
import { BPS, CHUTE_KEEP_OUT, CHUTE_X, CHUTE_Z, GRID, HELD, SLIP, movePpm, unitsToUsd } from "@/lib/math";
import { arrow, px, signed, usd } from "@/lib/format";
import { history, market } from "@/lib/market";
import { predict } from "@/lib/predict";
import type { Anim, View } from "@/lib/useGame";
import { ASSET_COLORS, MARKS } from "./AssetMark";
import CabinetMap from "./CabinetMap";

const U = 100;
const wx = (x: number) => (x - GRID / 2) / U;
const wz = (z: number) => (GRID / 2 - z) / U;
const CAMS = {
  floor: { pos: new THREE.Vector3(0, 9.1, 11.2), look: new THREE.Vector3(0, 0.75, -0.3) },
  top: { pos: new THREE.Vector3(0, 15.2, 1.2), look: new THREE.Vector3(0, 0, 0.1) },
};
const REST_Y = 3.9, DROP_Y = 1.35, CEIL = 8.5;
// Deeper than the UI colours: the key light washes pale plastic out
const SHELLS = ["#ecdcae", "#7a55ff", "#ff7a00", "#8fa9bf"];
const UP = "#43d69b", DOWN = "#ff8370", JACKET = "#ffd23f", CHALK = "#e8f0eb";

type Props = { cabinet: Cabinet | null; claw: { x: number; z: number }; view: View; anim: Anim; range: { max: number; min: number } | null; reduced: boolean };
type Entry = { g: THREE.Group; coin: THREE.Object3D; target: THREE.Vector3; key: string; id: number };

/** Coin face: asset colour, milled edge, mark. */
function coinTexture(asset: number) {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = ASSET_COLORS[asset]; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "rgba(20,28,26,.55)"; g.lineWidth = 8;
  g.beginPath(); g.arc(128, 128, 110, 0, Math.PI * 2); g.stroke();
  g.translate(50, 50); g.scale(6.5, 6.5);
  const p = new Path2D(MARKS[asset]);
  g.fillStyle = g.strokeStyle = "#1b2320"; g.lineWidth = 2.6;
  if (asset === 0) g.stroke(p); else g.fill(p, "evenodd");
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.center.set(0.5, 0.5); t.rotation = Math.PI / 2; // cylinder caps are mapped a quarter turn off
  return t;
}

function makeParts() {
  const phys = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);
  const steel = phys({ color: "#dfe7e6", metalness: 1, roughness: 0.2, envMapIntensity: 1.4 });
  const brass = phys({ color: "#d9a648", metalness: 1, roughness: 0.28 });
  const dome = phys({ color: "#ffffff", transparent: true, opacity: 0.2, roughness: 0.05, clearcoat: 1, depthWrite: false });
  const black = phys({ color: "#0c0f0f", roughness: 0.16, clearcoat: 1 });
  const shells = SHELLS.map((color) => phys({ color, roughness: 0.32, clearcoat: 0.8, side: THREE.DoubleSide }));
  const coins = SHELLS.map((color, i) => {
    const face = new THREE.MeshStandardMaterial({ map: coinTexture(i), roughness: 0.45, metalness: 0.15 });
    return [new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.4 }), face, face];
  });
  const geo = {
    lower: new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    upper: new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    ball: new THREE.SphereGeometry(1, 32, 24),
    band: new THREE.TorusGeometry(1.01, 0.07, 8, 40),
    coin: new THREE.CylinderGeometry(0.7, 0.7, 0.14, 32),
  };
  return { steel, brass, dome, black, shells, coins, geo };
}
type Parts = ReturnType<typeof makeParts>;

function buildCapsule(kind: number, asset: number, r: number, P: Parts) {
  const g = new THREE.Group(), body = new THREE.Group(), coin = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], shadow = false) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; body.add(m); return m;
  };
  if (kind === SEALED) add(P.geo.ball, P.black, true);
  else {
    add(P.geo.lower, P.shells[asset], true);
    add(P.geo.upper, P.dome);
    const disc = new THREE.Mesh(P.geo.coin, P.coins[asset]);
    disc.rotation.x = Math.PI / 2; disc.castShadow = true;
    coin.add(disc); coin.position.y = 0.2;
    body.add(coin);
  }
  const band = add(P.geo.band, kind === SEALED ? P.brass : P.steel);
  band.rotation.x = Math.PI / 2;
  body.scale.setScalar(r); body.position.y = r;
  g.add(body);
  return { g, coin };
}

function buildClaw(P: Parts) {
  const claw = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 0.5, 24), P.brass); hub.castShadow = true;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 10, 32), P.steel); collar.rotation.x = Math.PI / 2; collar.position.y = -0.24;
  claw.add(hub, collar);
  const prongs: THREE.Group[] = [];
  const arm = new THREE.BoxGeometry(0.13, 0.8, 0.09), tip = new THREE.BoxGeometry(0.12, 0.52, 0.08);
  for (let i = 0; i < 3; i++) {
    const yaw = new THREE.Group(); yaw.rotation.y = (i * Math.PI * 2) / 3;
    const hinge = new THREE.Group(); hinge.position.set(0, -0.2, 0.3);
    const a = new THREE.Mesh(arm, P.steel); a.position.y = -0.4; a.castShadow = true;
    const knuckle = new THREE.Group(); knuckle.position.y = -0.8; knuckle.rotation.x = 0.95;
    const t = new THREE.Mesh(tip, P.steel); t.position.y = -0.25; t.castShadow = true;
    knuckle.add(t); hinge.add(a, knuckle); yaw.add(hinge); claw.add(yaw);
    prongs.push(hinge);
  }
  return { claw, prongs };
}

/** Lettered plate along the front of the cabinet. */
function plateTexture(font: string) {
  const c = document.createElement("canvas"); c.width = 2048; c.height = 190;
  const g = c.getContext("2d")!;
  g.fillStyle = JACKET; g.fillRect(0, 0, 2048, 190);
  g.fillStyle = "#1b2320"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = `900 150px ${font}`; g.fillText("CLAW STREET", 1024, 102);
  g.font = `800 58px ${font}`;
  g.fillText("LONG", 330, 100); g.fillText("SHORT", 1718, 100);
  g.beginPath(); g.moveTo(230, 120); g.lineTo(250, 78); g.lineTo(270, 120); g.fill();
  g.beginPath(); g.moveTo(1800, 78); g.lineTo(1820, 120); g.lineTo(1840, 78); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** The back wall: big price, change since entry, and the live line. */
function drawBoard(g: CanvasRenderingContext2D, font: string, cab: Cabinet | null) {
  const W = g.canvas.width, H = g.canvas.height;
  const call = cab?.call.asset && cab.turnOwner !== NO_TURN ? cab.call : null, asset = call?.asset ?? 1;
  g.fillStyle = "#0c2024"; g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(163,186,184,.13)"; g.lineWidth = 2;
  for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo((i * W) / 12, 0); g.lineTo((i * W) / 12, H); g.stroke(); }
  for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, (i * H) / 6); g.lineTo(W, (i * H) / 6); g.stroke(); }
  const q = market().quotes[asset], h = history(asset);
  g.textBaseline = "alphabetic"; g.textAlign = "left";
  g.fillStyle = ASSET_COLORS[asset]; g.font = `900 120px ${font}`; g.fillText(SYMBOLS[asset], 40, 128);
  const w = g.measureText(SYMBOLS[asset]).width;
  g.fillStyle = CHALK; g.fillText(q ? px(q.price) : "", 40 + w + 34, 128);
  const ppm = call && q ? call.side * movePpm(call.entry, q.price) : 0;
  const color = !call ? CHALK : ppm > 0 ? UP : ppm < 0 ? DOWN : CHALK;
  if (call) {
    g.textAlign = "right"; g.fillStyle = color;
    g.fillText(`${arrow(ppm)} ${signed(ppm / 1e4, 3)}%`, W - 40, 128);
  }
  if (h.length < 2) return;
  const entry = call ? Number(call.entry) / 1e8 : null;
  const ps = h.map((t) => t.p).concat(entry ?? []);
  const lo = Math.min(...ps), hi = Math.max(...ps), pad = Math.max((hi - lo) * 0.15, hi * 1e-6);
  const y = (p: number) => H - 30 - ((p - lo + pad) / (hi - lo + 2 * pad)) * (H - 200);
  const t1 = h[h.length - 1].t, t0 = Math.min(h[0].t, t1 - 20_000), x = (t: number) => ((t - t0) / (t1 - t0)) * (W - 60);
  if (entry !== null) {
    g.strokeStyle = g.fillStyle = "#ecdcae"; g.lineWidth = 4; g.setLineDash([18, 14]);
    g.beginPath(); g.moveTo(0, y(entry)); g.lineTo(W, y(entry)); g.stroke(); g.setLineDash([]);
    g.textAlign = "left"; g.font = `800 44px ${font}`; g.fillText("ENTRY", 40, y(entry) - 12);
  }
  g.strokeStyle = color; g.lineWidth = 9; g.lineJoin = "round";
  g.beginPath(); h.forEach((t, i) => (i ? g.lineTo(x(t.t), y(t.p)) : g.moveTo(x(t.t), y(t.p)))); g.stroke();
  g.fillStyle = color; g.beginPath(); g.arc(x(t1), y(h[h.length - 1].p), 13, 0, 7); g.fill();
}

export default function Cabinet3D(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const st = useRef(props);
  st.current = props;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = host.current!, ov = overlay.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" }); }
    catch { setFailed(true); return; }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.className = "block h-full w-full";
    el.prepend(renderer.domElement);
    const font = getComputedStyle(document.documentElement).getPropertyValue("--font-big") || "sans-serif";

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.5;
    const cam = new THREE.PerspectiveCamera(46, 1, 0.1, 60);
    const look = CAMS.floor.look.clone();
    cam.position.set(0, 8.2, 12.8).sub(look).multiplyScalar(Math.max(1, (1.2 * el.clientHeight) / (el.clientWidth || 1))).add(look);

    scene.add(new THREE.HemisphereLight("#dfeeee", "#0a1719", 0.9));
    const spot = new THREE.SpotLight("#ffeccb", 120, 32, 0.75, 0.6, 1.6);
    spot.position.set(1.5, 11, 4); spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0004;
    scene.add(spot, spot.target);

    const P = makeParts();
    const board = document.createElement("canvas"); board.width = 1280; board.height = 620;
    const boardTex = new THREE.CanvasTexture(board); boardTex.colorSpace = THREE.SRGBColorSpace; boardTex.anisotropy = 8;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 5.23), new THREE.MeshBasicMaterial({ map: boardTex, toneMapped: false }));
    wall.position.set(0, 2.9, -5.45); scene.add(wall);

    // Frame: brass posts and rails, steel base, lettered plate
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.receiveShadow = true; scene.add(b); return b;
    };
    for (const x of [-5.55, 5.55]) { box(0.22, 6.4, 0.22, x, 2.6, -5.45, P.brass); box(0.22, 1.5, 0.22, x, 0.05, 5.55, P.brass); box(0.14, 0.14, 11, x, 0.75, 0, P.brass); }
    box(11.3, 0.24, 0.24, 0, 5.65, -5.45, P.brass);
    box(11.3, 0.14, 0.14, 0, 0.75, 5.55, P.brass);
    box(11.1, 0.5, 11.1, 0, -0.95, 0, new THREE.MeshStandardMaterial({ color: "#0d1f22", roughness: 0.8 }));
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 1), new THREE.MeshBasicMaterial({ map: plateTexture(font), toneMapped: false }));
    plate.position.set(0, -0.5, 5.68); plate.rotation.x = -0.35; scene.add(plate);

    // The floor and everything on it lean together
    const tray = new THREE.Group(); scene.add(tray);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(10.7, 0.16, 10.7), new THREE.MeshStandardMaterial({ color: "#1d4a4c", roughness: 0.75 }));
    floor.position.y = -0.08; floor.receiveShadow = true;
    const grid = new THREE.GridHelper(10, 10, "#7fb1ad", "#7fb1ad");
    (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.2; grid.position.y = 0.008;
    tray.add(floor, grid);
    const cr = CHUTE_KEEP_OUT / U;
    const chute = new THREE.Group(); chute.position.set(wx(CHUTE_X), 0, wz(CHUTE_Z));
    const pit = new THREE.Mesh(new THREE.CircleGeometry(cr * 0.94, 40), new THREE.MeshBasicMaterial({ color: "#04090a" })); pit.rotation.x = -Math.PI / 2; pit.position.y = 0.014;
    const lip = new THREE.Mesh(new THREE.TorusGeometry(cr, 0.09, 10, 48), P.brass); lip.rotation.x = Math.PI / 2; lip.position.y = 0.05;
    chute.add(pit, lip); tray.add(chute);

    const { claw, prongs } = buildClaw(P);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 8), P.steel);
    scene.add(claw, cable);
    // Aim: a full thin ring, and a thick one that fills to the live grip
    const flat = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, toneMapped: false });
    const track = new THREE.Mesh(new THREE.RingGeometry(0.8, 0.98, 64), flat("#04090a", 0.55));
    const fill = new THREE.Mesh(new THREE.RingGeometry(0.8, 0.98, 64, 1, Math.PI / 2, -Math.PI * 2), flat(JACKET, 1));
    (fill.material as THREE.Material).side = THREE.DoubleSide;
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), flat(CHALK, 1));
    const aim = new THREE.Group(); aim.add(track, fill, dot); aim.rotation.x = -Math.PI / 2; aim.position.y = 0.03; tray.add(aim);
    [track, fill, dot].forEach((m, i) => { m.renderOrder = 5 + i; });

    const entries = new Map<number, Entry>(), labels = new Map<number, HTMLDivElement>();
    let held: { t0: number; g: THREE.Group; r: number } | null = null;
    const chuteLabel = document.createElement("div");
    chuteLabel.className = "absolute top-0 left-0 rounded-sm bg-pit px-1 text-xs font-bold whitespace-nowrap text-brass"; chuteLabel.textContent = "Prize chute";
    ov.appendChild(chuteLabel);

    let far = 1;
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      cam.aspect = w / h; cam.updateProjectionMatrix();
      far = Math.max(1, 1.2 / cam.aspect); // step back when the frame is narrow, so the full width stays in view
    };
    const ro = new ResizeObserver(resize); ro.observe(el); resize();

    const v = new THREE.Vector3(), goal = new THREE.Vector3(), camAt = new THREE.Vector3();
    const toScreen = (p: THREE.Vector3) => { v.copy(p).project(cam); return { x: ((v.x + 1) / 2) * el.clientWidth, y: ((1 - v.y) / 2) * el.clientHeight }; };
    let raf = 0, last = performance.now(), slow = 0;
    let tilts = -1, tiltRef = 0n, swing = { t0: -1e9, dir: 0 };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const { cabinet, claw: cp, view, anim, range, reduced } = st.current;
      const ease = reduced ? 1 : 1 - Math.exp(-dt * 8);
      const quotes = market().quotes;

      if (view === "tour") { const a = reduced ? 0.4 : Math.sin(now / 5200) * 0.42; goal.set(Math.sin(a) * 12.8, 8.2, Math.cos(a) * 12.8); camAt.copy(CAMS.floor.look); }
      else { goal.copy(CAMS[view].pos); camAt.copy(CAMS[view].look); }
      goal.sub(camAt).multiplyScalar(far).add(camAt);
      const glide = reduced ? 1 : 1 - Math.exp(-dt * 4.5);
      cam.position.lerp(goal, glide); look.lerp(camAt, glide); cam.lookAt(look);

      // Lean with SOL since the last tilt; swing when the program applies one
      const sol = quotes[1];
      if (cabinet) {
        if (tilts >= 0 && cabinet.tilts > tilts && tiltRef > 0n) swing = { t0: now, dir: Math.sign(movePpm(tiltRef, cabinet.tiltRef)) };
        tilts = cabinet.tilts; tiltRef = cabinet.tiltRef;
      }
      const ppm = sol && tiltRef > 0n ? movePpm(tiltRef, sol.price) : 0;
      const s = (now - swing.t0) / 1000;
      const lean = Math.max(-1, Math.min(1, ppm / 400)) * 0.05 + (reduced || s > 3 ? 0 : swing.dir * 0.12 * Math.exp(-s * 1.6) * Math.cos(s * 6));
      tray.rotation.z += (-lean - tray.rotation.z) * (reduced ? 1 : 1 - Math.exp(-dt * 6));

      const live = new Set<number>();
      cabinet?.capsules.forEach((c, i) => {
        if (!c.active) return;
        live.add(i);
        const key = `${c.id}:${c.kind}:${c.mintIdx}:${c.radius}`;
        let e = entries.get(i);
        if (e && e.key !== key) { tray.remove(e.g); e = undefined; }
        if (!e) {
          const { g, coin } = buildCapsule(c.kind, c.mintIdx, c.radius / U, P);
          g.position.set(wx(c.x), reduced ? 0 : 2.5, wz(c.z)); // new stock drops in from above
          tray.add(g);
          e = { g, coin, target: new THREE.Vector3(), key, id: c.id };
          entries.set(i, e);
        }
        e.target.set(wx(c.x), 0, wz(c.z));
      });
      const t = (now - anim.t0) / 1000;
      for (const [i, e] of entries) {
        if (!live.has(i)) { tray.remove(e.g); entries.delete(i); labels.get(i)?.remove(); labels.delete(i); continue; }
        // A slipped capsule leaves the floor for a moment before it slides away
        const hop = !reduced && anim.phase === "lift" && anim.outcome === SLIP && anim.capsule?.id === e.id && t < 0.6 ? Math.sin((t / 0.6) * Math.PI) * 1.1 : 0;
        const y = e.g.position.y;
        e.g.position.lerp(e.target, ease);
        e.g.position.y = hop || Math.max(0, y - dt * 7);
        e.coin.lookAt(cam.position);
        if (!reduced) e.coin.rotateY(Math.sin(now / 1100 + i * 1.7) * 0.35);
      }

      // Claw: drop 0.9 s, hold until the roll, lift 0.9 s, then carry a prize to the chute
      const drop = anim.phase === "drop" ? Math.min(1, t / 0.9) : anim.phase === "hold" ? 1 : anim.phase === "lift" ? Math.max(0, 1 - t / 0.9) : 0;
      const dropE = drop * drop * (3 - 2 * drop);
      const won = anim.phase === "lift" && anim.outcome === HELD ? anim.capsule : undefined;
      const carry = won ? Math.max(0, Math.min(1, (t - 0.8) / 0.7)) : 0, carryE = carry * carry * (3 - 2 * carry);
      goal.set(wx(cp.x) + (chute.position.x - wx(cp.x)) * carryE, 0, wz(cp.z) + (chute.position.z - wz(cp.z)) * carryE);
      const follow = carry > 0 ? 1 : ease;
      claw.position.set(claw.position.x + (goal.x - claw.position.x) * follow, REST_Y + (DROP_Y - REST_Y) * dropE, claw.position.z + (goal.z - claw.position.z) * follow);
      claw.rotation.z = reduced ? 0 : Math.max(-0.25, Math.min(0.25, (goal.x - claw.position.x) * 0.6)) + (anim.phase === "idle" ? Math.sin(now / 620) * 0.03 : 0);
      const letGo = won && t > 1.55;
      const shut = letGo ? 0 : anim.phase === "hold" || anim.phase === "lift" ? 1 : anim.phase === "drop" ? Math.max(0, (t - 0.75) / 0.15) : 0;
      for (const p of prongs) p.rotation.x = -0.62 + 0.62 * Math.min(1, shut) - (won && !letGo ? 0.12 : 0);
      const len = CEIL - claw.position.y;
      cable.scale.y = len; cable.position.set(claw.position.x, claw.position.y + len / 2, claw.position.z);
      if (won) {
        if (held?.t0 !== anim.t0) {
          if (held) scene.remove(held.g);
          held = { t0: anim.t0, r: won.radius / U, g: buildCapsule(won.kind, won.mintIdx, won.radius / U, P).g };
          scene.add(held.g);
        }
        const fall = letGo ? (t - 1.55) ** 2 * 30 : 0;
        held.g.position.set(claw.position.x, Math.max(-3, claw.position.y - 1 - held.r - fall), claw.position.z);
      } else if (held) { scene.remove(held.g); held = null; }

      const p = cabinet && range ? predict(cabinet, cp, range, quotes) : null;
      aim.visible = anim.phase === "idle" || anim.phase === "drop";
      aim.position.x = claw.position.x; aim.position.z = claw.position.z;
      fill.geometry.setDrawRange(0, Math.round((64 * (p?.grip ?? 0)) / BPS) * 6);
      (fill.material as THREE.MeshBasicMaterial).color.set(!p?.boost ? JACKET : p.boost > 0 ? UP : DOWN);

      if (now - slow > 250) { slow = now; drawBoard(board.getContext("2d")!, font, cabinet); boardTex.needsUpdate = true; }
      renderer.render(scene, cam);

      // Value chips: nearest first, nudged up until they stop overlapping
      const W = el.clientWidth;
      const items = [...entries].map(([i, e]) => {
        e.g.getWorldPosition(v); v.y += (cabinet!.capsules[i].radius / U) * 2 + 0.12;
        return { i, ...toScreen(v.clone()) };
      }).sort((a, b) => b.y - a.y);
      const cs = toScreen(v.set(chute.position.x, 0, chute.position.z)), cw = chuteLabel.offsetWidth / 2;
      chuteLabel.style.transform = `translate(${(cs.x - cw).toFixed(1)}px, ${(cs.y - 9).toFixed(1)}px)`;
      chuteLabel.hidden = W < 500; // too crowded on a phone
      const placed = chuteLabel.hidden ? [] : [{ x0: cs.x - cw, x1: cs.x + cw, y0: cs.y - 9, y1: cs.y + 9 }]; // chips make room for it
      for (const it of items) {
        const c = cabinet!.capsules[it.i], q = quotes[c.mintIdx], sealed = c.kind === SEALED;
        let lab = labels.get(it.i);
        if (!lab) { lab = document.createElement("div"); ov.appendChild(lab); labels.set(it.i, lab); }
        const cls = `chip${sealed ? " sealed" : ""}${p?.capsule === it.i ? " aimed" : ""}`;
        const text = sealed ? "Sealed" : q ? usd(unitsToUsd(c.mintIdx, c.amount, q.price)) : SYMBOLS[c.mintIdx];
        if (lab.className !== cls) lab.className = cls;
        if (lab.textContent !== text) { lab.textContent = text; lab.style.setProperty("--c", sealed ? "#d9a648" : ASSET_COLORS[c.mintIdx]); }
        const w = lab.offsetWidth, h = lab.offsetHeight, x = Math.max(2, Math.min(W - w - 2, it.x - w / 2));
        let y = it.y - h;
        for (let k = 0; k < 6 && placed.some((o) => x < o.x1 && x + w > o.x0 && y < o.y1 && y + h > o.y0); k++) y -= h * 0.6;
        placed.push({ x0: x, x1: x + w, y0: y, y1: y + h });
        lab.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); ov.replaceChildren();
      scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
      pmrem.dispose(); renderer.dispose(); renderer.domElement.remove();
    };
  }, []);

  if (failed) return <CabinetMap cabinet={props.cabinet} claw={props.claw} />;
  return (
    <div ref={host} className="relative h-full w-full" role="img" aria-label={`Claw machine with ${props.cabinet?.capsules.filter((c) => c.active).length ?? 0} prize capsules`}>
      <div ref={overlay} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden />
    </div>
  );
}
