"use client";
// The cabinet in three.js. World mapping is 1:1 with on-chain grid units:
// world x = (x - 500) / 100, world z = (500 - z) / 100, capsule radius = radius / 100.
// The floor leans live with SOL, the back wall is the quote board, and the ring under the claw fills with grip.
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { type Cabinet, LIFT, type Lift, SEALED, SYMBOLS } from "@/lib/chain";
import { BPS, CHUTE_KEEP_OUT, CHUTE_X, CHUTE_Z, GRID, HELD, SLIP, movePpm, unitsToUsd } from "@/lib/math";
import { arrow, px, signed, usd } from "@/lib/format";
import { history, market } from "@/lib/market";
import { predict } from "@/lib/predict";
import type { Anim, View } from "@/lib/useGame";
import { ASSET_COLORS, PLUSH } from "./AssetMark";
import CabinetMap from "./CabinetMap";

const U = 100;
const wx = (x: number) => (x - GRID / 2) / U;
const wz = (z: number) => (GRID / 2 - z) / U;
const CAMS = {
  floor: { pos: new THREE.Vector3(0, 9.4, 12.1), look: new THREE.Vector3(0, 0.62, -0.1) },
  top: { pos: new THREE.Vector3(0, 15.2, 1.2), look: new THREE.Vector3(0, 0, 0.1) },
};
const REST_Y = 3.9, DROP_Y = 1.35, CEIL = 7.1, TOP = 5.9;
/** A hanging prize rises with its grip: just off the floor at 0%, at the rail at 100%. */
const hangY = (grip: number) => DROP_Y + 0.35 + (grip / LIFT.FULL) * 3.1;
const UP = "#a6ff2e", DOWN = "#ff9cc4", GOLD = "#ffcf3a", MAGENTA = "#ff2fb2", INK = "#1a0630", CHALK = "#ffffff";
const PLUSH_H = 3.1, SEALED_H = 2.35; // in capsule radii

type Props = { cabinet: Cabinet | null; claw: { x: number; z: number }; view: View; anim: Anim; range: { max: number; min: number } | null; reduced: boolean; lift: Lift | null; asset: number };
type Entry = { g: THREE.Group; toy: THREE.Sprite; h: number; target: THREE.Vector3; key: string; id: number };

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const blob = () => canvasTexture(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  r.addColorStop(0, "rgba(6,0,14,.85)"); r.addColorStop(0.55, "rgba(6,0,14,.5)"); r.addColorStop(1, "rgba(6,0,14,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});

function makeParts() {
  const phys = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);
  const manager = new THREE.LoadingManager();
  const loaded = new Promise<void>((done) => { manager.onLoad = done; });
  const load = (src: string) => { const t = new THREE.TextureLoader(manager).load(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const toy = (src: string) => new THREE.SpriteMaterial({ map: load(src), alphaTest: 0.35, toneMapped: false });
  return {
    loaded,
    chrome: phys({ color: "#f1eefb", metalness: 1, roughness: 0.14, envMapIntensity: 2 }),
    gold: phys({ color: "#ffc23a", metalness: 1, roughness: 0.2, envMapIntensity: 1.9 }),
    velvet: new THREE.MeshStandardMaterial({ map: load("/art/wall.webp"), roughness: 0.8 }),
    toys: PLUSH.map(toy), sealed: toy("/art/sealed.webp"),
    pads: ["#e39a00", "#6a24e8", "#ee5a00", "#3f86d0", "#4da800"].map((color) => phys({ color, roughness: 0.35, clearcoat: 1 })),
    shadow: new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false }),
    glow: (color: string) => new THREE.MeshBasicMaterial({ color, toneMapped: false }),
  };
}
type Parts = ReturnType<typeof makeParts>;

/** A prize: plush (or slimed sealed ball) on a gold-rimmed pad as wide as its on-chain radius. */
function buildPrize(kind: number, asset: number, r: number, P: Parts) {
  const g = new THREE.Group(), base = new THREE.Group(), sealed = kind === SEALED;
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(r * 3, r * 3), P.shadow); shade.rotation.x = -Math.PI / 2; shade.position.y = 0.012;
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, 0.09, 40), P.pads[sealed ? 4 : asset]); pad.position.y = 0.05;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.045, 10, 44), P.gold); rim.rotation.x = Math.PI / 2; rim.position.y = 0.06;
  base.add(shade, pad, rim);
  const toy = new THREE.Sprite(sealed ? P.sealed : P.toys[asset]), h = r * (sealed ? SEALED_H : PLUSH_H);
  toy.scale.setScalar(h); toy.center.set(0.5, 0.06); toy.position.y = 0.1;
  g.add(base, toy);
  return { g, base, toy, h };
}

function buildClaw(P: Parts) {
  const claw = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 0.5, 24), P.gold); hub.castShadow = true;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 10, 32), P.chrome); collar.rotation.x = Math.PI / 2; collar.position.y = -0.24;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), P.gold); dome.position.y = 0.25;
  const lamp = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 10, 32), P.glow(MAGENTA)); lamp.rotation.x = Math.PI / 2; lamp.position.y = -0.04;
  claw.add(hub, collar, dome, lamp);
  const prongs: THREE.Group[] = [];
  const arm = new THREE.BoxGeometry(0.13, 0.8, 0.09), tip = new THREE.BoxGeometry(0.12, 0.52, 0.08);
  for (let i = 0; i < 3; i++) {
    const yaw = new THREE.Group(); yaw.rotation.y = (i * Math.PI * 2) / 3;
    const hinge = new THREE.Group(); hinge.position.set(0, -0.2, 0.3);
    const a = new THREE.Mesh(arm, P.chrome); a.position.y = -0.4; a.castShadow = true;
    const knuckle = new THREE.Group(); knuckle.position.y = -0.8; knuckle.rotation.x = 0.95;
    const t = new THREE.Mesh(tip, P.chrome); t.position.y = -0.25; t.castShadow = true;
    knuckle.add(t); hinge.add(a, knuckle); yaw.add(hinge); claw.add(yaw);
    prongs.push(hinge);
  }
  return { claw, prongs };
}

/** Lettered marquee along the front of the cabinet. */
const plateTexture = (font: string) => canvasTexture(2048, 190, (g) => {
  const bg = g.createLinearGradient(0, 0, 0, 190);
  bg.addColorStop(0, "#ff6ccb"); bg.addColorStop(0.45, MAGENTA); bg.addColorStop(1, "#8f0d62");
  g.fillStyle = bg; g.fillRect(0, 0, 2048, 190);
  g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.strokeStyle = INK; g.fillStyle = GOLD;
  const text = (t: string, x: number, size: number) => { g.font = `${size}px ${font}`; g.lineWidth = size * 0.18; g.strokeText(t, x, 104); g.fillText(t, x, 104); };
  text("CLAW STREET", 1024, 142); text("LONG", 300, 74); text("SHORT", 1748, 74);
  g.fillStyle = "#fff8c9";
  for (let x = 32; x < 2048; x += 64) for (const y of [14, 176]) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
});

/** The back wall: big price, change since entry, and the live line. While a prize hangs, its grip fills the bottom edge. */
function drawBoard(g: CanvasRenderingContext2D, font: string, lift: Lift | null, pick: number) {
  const W = g.canvas.width, H = g.canvas.height;
  const call = lift && lift.entry > 0n ? lift : null, asset = lift?.asset ?? pick;
  g.fillStyle = "#0d0218"; g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(196,160,255,.14)"; g.lineWidth = 2;
  for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo((i * W) / 12, 0); g.lineTo((i * W) / 12, H); g.stroke(); }
  for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, (i * H) / 6); g.lineTo(W, (i * H) / 6); g.stroke(); }
  const q = market().quotes[asset], h = history(asset);
  g.textBaseline = "alphabetic"; g.textAlign = "left";
  g.fillStyle = ASSET_COLORS[asset]; g.font = `112px ${font}`; g.fillText(SYMBOLS[asset], 40, 128);
  const w = g.measureText(SYMBOLS[asset]).width;
  g.fillStyle = CHALK; g.fillText(q ? px(q.price) : "", 40 + w + 34, 128);
  const ppm = call && q ? call.side * movePpm(call.entry, q.price) : 0;
  const color = !call ? CHALK : ppm > 0 ? UP : ppm < 0 ? DOWN : CHALK;
  if (call) {
    g.textAlign = "right"; g.fillStyle = color;
    g.fillText(`${arrow(ppm)} ${signed(ppm / 1e4, 3)}%`, W - 40, 128);
  }
  if (lift) {
    const f = lift.grip / LIFT.FULL;
    g.fillStyle = "rgba(255,255,255,.14)"; g.fillRect(0, H - 26, W, 26);
    g.fillStyle = lift.grip >= lift.start ? UP : DOWN; g.fillRect(0, H - 26, W * f, 26);
  }
  if (h.length < 2) return;
  const entry = call ? Number(call.entry) / 1e8 : null;
  const ps = h.map((t) => t.p).concat(entry ?? []);
  const lo = Math.min(...ps), hi = Math.max(...ps), pad = Math.max((hi - lo) * 0.15, hi * 1e-6);
  const y = (p: number) => H - 30 - ((p - lo + pad) / (hi - lo + 2 * pad)) * (H - 200);
  const t1 = h[h.length - 1].t, t0 = Math.min(h[0].t, t1 - 20_000), x = (t: number) => ((t - t0) / (t1 - t0)) * (W - 60);
  if (entry !== null) {
    g.strokeStyle = g.fillStyle = GOLD; g.lineWidth = 4; g.setLineDash([18, 14]);
    g.beginPath(); g.moveTo(0, y(entry)); g.lineTo(W, y(entry)); g.stroke(); g.setLineDash([]);
    g.textAlign = "left"; g.font = `42px ${font}`; g.fillText("ENTRY", 40, y(entry) - 12);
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
  const [drawn, setDrawn] = useState(false);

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
    const font = getComputedStyle(document.documentElement).getPropertyValue("--font-lucky") || "sans-serif";

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.5;
    const cam = new THREE.PerspectiveCamera(46, 1, 0.1, 60);
    const look = CAMS.floor.look.clone();
    cam.position.set(0, 8.2, 12.8).sub(look).multiplyScalar(Math.max(1, (1.2 * el.clientHeight) / (el.clientWidth || 1))).add(look);

    scene.add(new THREE.HemisphereLight("#f0dcff", "#2a0b48", 1.1));
    const spot = new THREE.SpotLight("#ffeccb", 92, 32, 0.75, 0.6, 1.6);
    spot.position.set(1.5, 11, 4); spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0004;
    scene.add(spot, spot.target);
    for (const [color, x] of [[MAGENTA, -5], ["#3df5ff", 5]] as const) { const l = new THREE.PointLight(color, 30, 16, 1.6); l.position.set(x * 1.15, 5.2, -2.5); scene.add(l); }

    const P = makeParts();
    let art = false, warm = 0;
    void P.loaded.then(() => { art = true; });
    const board = document.createElement("canvas"); board.width = 1280; board.height = 620;
    const boardTex = new THREE.CanvasTexture(board); boardTex.colorSpace = THREE.SRGBColorSpace; boardTex.anisotropy = 8;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 3.97), new THREE.MeshBasicMaterial({ map: boardTex, toneMapped: false }));
    screen.position.set(0, 2.95, -5.27); scene.add(screen);

    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.receiveShadow = true; scene.add(b); return b;
    };
    // Tufted back wall with the quote board set in a gold frame
    for (const x of [-2.75, 2.75]) box(5.5, 5.8, 0.1, x, 2.8, -5.45, P.velvet);
    box(8.6, 4.35, 0.12, 0, 2.95, -5.36, P.gold);
    const pink = P.glow(MAGENTA), cyan = P.glow("#3df5ff"), bulb = P.glow("#fff3b8");
    box(10.8, 0.07, 0.07, 0, 0.1, -5.36, pink);
    // Gold frame, neon side strips, glass, marquee
    const glass = new THREE.MeshPhysicalMaterial({ color: "#d9c4ff", transparent: true, opacity: 0.07, roughness: 0.05, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide });
    for (const x of [-5.6, 5.6]) {
      box(0.26, 8, 0.26, x, 3.3, -5.45, P.gold); box(0.26, 1.6, 0.26, x, 0.05, 5.6, P.gold);
      box(0.16, 0.16, 11, x, 0.75, 0, P.gold); box(0.12, 0.16, 11.2, x, CEIL, 0, P.gold);
      box(0.05, 0.05, 10.8, x * 0.978, 0.86, 0, x < 0 ? pink : cyan);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(11, 5.2), glass); pane.rotation.y = Math.PI / 2; pane.position.set(x, 3.3, 0); scene.add(pane);
    }
    box(11.5, 0.3, 0.3, 0, TOP, -5.45, P.gold);
    for (let x = -5; x <= 5; x++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), bulb); b.position.set(x, TOP, -5.27); scene.add(b); }
    box(11.4, 0.16, 0.16, 0, 0.75, 5.6, P.gold);
    box(11.2, 0.5, 11.2, 0, -0.95, 0, new THREE.MeshStandardMaterial({ color: "#1d0636", roughness: 0.6 }));
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(10.9, 1.01), new THREE.MeshBasicMaterial({ toneMapped: false }));
    plate.position.set(0, -0.5, 5.7); plate.rotation.x = -0.35; scene.add(plate);
    // Canvas text needs the display face loaded first
    void document.fonts.load(`20px ${font}`, "CLAW").catch(() => {}).then(() => { plate.material.map = plateTexture(font); plate.material.needsUpdate = true; });
    // Gantry: a rail that follows the claw front to back, with a trolley over the cable
    const rail = box(11.2, 0.13, 0.13, 0, CEIL, 0, P.chrome), trolley = box(0.62, 0.3, 0.5, 0, CEIL, 0, P.gold);

    // The floor and everything on it lean together
    const tray = new THREE.Group(); scene.add(tray);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(10.7, 0.16, 10.7), new THREE.MeshPhysicalMaterial({ color: "#3a1276", roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.4, envMapIntensity: 0.7 }));
    floor.position.y = -0.08; floor.receiveShadow = true;
    const grid = new THREE.GridHelper(10, 10, "#d9b8ff", "#d9b8ff");
    (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.16; grid.position.y = 0.008;
    tray.add(floor, grid);
    const cr = CHUTE_KEEP_OUT / U;
    const chute = new THREE.Group(); chute.position.set(wx(CHUTE_X), 0, wz(CHUTE_Z));
    const pit = new THREE.Mesh(new THREE.CircleGeometry(cr * 0.94, 40), new THREE.MeshBasicMaterial({ color: "#050009" })); pit.rotation.x = -Math.PI / 2; pit.position.y = 0.014;
    const lip = new THREE.Mesh(new THREE.TorusGeometry(cr, 0.09, 10, 48), P.gold); lip.rotation.x = Math.PI / 2; lip.position.y = 0.05;
    const slime = new THREE.Mesh(new THREE.TorusGeometry(cr * 0.86, 0.05, 10, 48), P.glow(UP)); slime.rotation.x = Math.PI / 2; slime.position.y = 0.06;
    chute.add(pit, lip, slime); tray.add(chute);

    const { claw, prongs } = buildClaw(P);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 8), P.chrome);
    scene.add(claw, cable);
    // Aim: a full thin ring, and a thick one that fills to the live grip
    const flat = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, toneMapped: false });
    const track = new THREE.Mesh(new THREE.RingGeometry(0.8, 0.98, 64), flat(INK, 0.6));
    const fill = new THREE.Mesh(new THREE.RingGeometry(0.8, 0.98, 64, 1, Math.PI / 2, -Math.PI * 2), flat(GOLD, 1));
    (fill.material as THREE.Material).side = THREE.DoubleSide;
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), flat(CHALK, 1));
    const aim = new THREE.Group(); aim.add(track, fill, dot); aim.rotation.x = -Math.PI / 2; aim.position.y = 0.03; tray.add(aim);
    [track, fill, dot].forEach((m, i) => { m.renderOrder = 5 + i; });

    const entries = new Map<number, Entry>(), labels = new Map<number, HTMLDivElement>();
    let held: { id: number; g: THREE.Group; r: number } | null = null;
    const chuteLabel = document.createElement("div");
    chuteLabel.className = "chute-tag"; chuteLabel.textContent = "Prize chute";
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
      const { cabinet, claw: cp, view, anim, range, reduced, lift } = st.current;
      const ease = reduced ? 1 : 1 - Math.exp(-dt * 8);
      const quotes = market().quotes;

      if (view === "tour") { const a = reduced ? 0.4 : Math.sin(now / 5200) * 0.42; goal.set(Math.sin(a) * 12.8, 8.2, Math.cos(a) * 12.8); camAt.copy(CAMS.floor.look); }
      else if (lift && view === "floor" && !reduced && anim.phase === "hold") { // move in on the hanging prize, with the price wall behind it
        camAt.set(claw.position.x * 0.75, 2.5, claw.position.z * 0.5); goal.set(claw.position.x * 0.6, 4.6, claw.position.z + 8.2);
      }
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
          const { g, toy, h } = buildPrize(c.kind, c.mintIdx, c.radius / U, P);
          g.position.set(wx(c.x), reduced ? 0 : 2.5, wz(c.z)); // new stock drops in from above
          tray.add(g);
          e = { g, toy, h, target: new THREE.Vector3(), key, id: c.id };
          entries.set(i, e);
        }
        e.target.set(wx(c.x), 0, wz(c.z));
      });
      const t = (now - anim.t0) / 1000;
      const hung = lift && anim.phase === "hold" ? cabinet?.capsules[cabinet.dropCapsule] : undefined, hanging = !!hung;
      for (const [i, e] of entries) {
        e.g.visible = !(hanging && cabinet?.dropCapsule === i); // it is in the claw
        if (!live.has(i)) { tray.remove(e.g); entries.delete(i); labels.get(i)?.remove(); labels.delete(i); continue; }
        // A slipped capsule leaves the floor for a moment before it slides away
        const hop = !reduced && !anim.hung && anim.phase === "lift" && anim.outcome === SLIP && anim.capsule?.id === e.id && t < 0.6 ? Math.sin((t / 0.6) * Math.PI) * 1.1 : 0;
        const fell = anim.hung && anim.phase === "lift" && anim.outcome === SLIP && anim.capsule?.id === e.id && t < 0.05;
        const y = fell && !reduced ? Math.max(0, claw.position.y - 1) : e.g.position.y; // it falls from where it hung
        e.g.position.lerp(e.target, ease);
        e.g.position.y = hop || Math.max(0, y - dt * 7);
        // Feet on the pad from the front, centred on it from above, so the aim ring always meets the prize
        const above = view === "top" ? 0.5 : 0.06;
        e.toy.center.y += (above - e.toy.center.y) * ease;
        e.toy.position.y = view === "top" ? 0.4 : 0.1;
        const sway = reduced ? 0 : Math.sin(now / 900 + i * 1.7) * 0.035;
        e.toy.scale.set(e.h * (1 + sway * 0.5), e.h * (1 - sway), 1);
      }

      // Claw: drop 0.9 s, hold until the roll, lift 0.9 s, then carry a prize to the chute
      const drop = anim.phase === "drop" ? Math.min(1, t / 0.9) : anim.phase === "hold" ? 1 : anim.phase === "lift" ? Math.max(0, 1 - t / 0.9) : 0;
      const dropE = drop * drop * (3 - 2 * drop);
      const won = anim.phase === "lift" && anim.outcome === HELD ? anim.capsule : undefined, inClaw = won ?? hung;
      const carry = won ? Math.max(0, Math.min(1, (t - 0.8) / 0.7)) : 0, carryE = carry * carry * (3 - 2 * carry);
      goal.set(wx(cp.x) + (chute.position.x - wx(cp.x)) * carryE, 0, wz(cp.z) + (chute.position.z - wz(cp.z)) * carryE);
      const follow = carry > 0 ? 1 : ease;
      // Grip is height: the price carries the prize up and down
      const y = hung ? claw.position.y + (hangY(lift!.grip) - claw.position.y) * (reduced ? 1 : 1 - Math.exp(-dt * 5))
        : anim.hung && anim.phase === "lift" ? claw.position.y + (REST_Y - claw.position.y) * ease : REST_Y + (DROP_Y - REST_Y) * dropE;
      claw.position.set(claw.position.x + (goal.x - claw.position.x) * follow, y, claw.position.z + (goal.z - claw.position.z) * follow);
      claw.rotation.z = reduced ? 0 : Math.max(-0.25, Math.min(0.25, (goal.x - claw.position.x) * 0.6)) + (hung ? Math.sin(now / 210) * 0.07 * (1.15 - lift!.grip / LIFT.FULL) : anim.phase === "idle" ? Math.sin(now / 620) * 0.03 : 0);
      const letGo = won && t > 1.55;
      const shut = letGo ? 0 : anim.phase === "hold" || anim.phase === "lift" ? 1 : anim.phase === "drop" ? Math.max(0, (t - 0.75) / 0.15) : 0;
      for (const p of prongs) p.rotation.x = -0.62 + 0.62 * Math.min(1, shut) - (inClaw && !letGo ? 0.12 : 0);
      const len = CEIL - claw.position.y;
      rail.visible = trolley.visible = cable.visible = view !== "top"; // from above they would cover the prizes
      rail.position.z = claw.position.z; trolley.position.set(claw.position.x, CEIL, claw.position.z);
      cable.scale.y = len; cable.position.set(claw.position.x, claw.position.y + len / 2, claw.position.z);
      if (inClaw) {
        if (held?.id !== inClaw.id) {
          if (held) scene.remove(held.g);
          held = { id: inClaw.id, r: inClaw.radius / U, g: buildPrize(inClaw.kind, inClaw.mintIdx, inClaw.radius / U, P).g };
          scene.add(held.g);
        }
        const fall = letGo ? (t - 1.55) ** 2 * 30 : 0;
        held.g.position.set(claw.position.x, Math.max(-3, claw.position.y - 1 - held.r - fall), claw.position.z);
        held.g.rotation.z = claw.rotation.z;
      } else if (held) { scene.remove(held.g); held = null; }

      const p = cabinet && range ? predict(cabinet, cp, range) : null;
      aim.visible = anim.phase === "idle" || anim.phase === "drop";
      aim.position.x = claw.position.x; aim.position.z = claw.position.z;
      fill.geometry.setDrawRange(0, Math.round((64 * (p?.aim ?? 0)) / BPS) * 6);

      if (now - slow > 250) { slow = now; drawBoard(board.getContext("2d")!, font, lift, st.current.asset); boardTex.needsUpdate = true; }
      renderer.render(scene, cam);
      // Reading a pixel waits for the GPU, so tags and picture appear together
      if (art && warm < 3 && cabinet && ++warm === 3) {
        const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        setDrawn(true);
      }

      // Value chips: nearest first, nudged up until they stop overlapping
      const W = el.clientWidth;
      const items = [...entries].map(([i, e]) => {
        e.g.getWorldPosition(v); v.y += view === "top" ? 0 : e.h * 0.94 + 0.1; if (view === "top") v.z -= e.h * 0.5;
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
        lab.hidden = hanging || sealed && W < 500 && p?.capsule !== it.i; // the capsule already shows a question mark
        if (lab.hidden) continue;
        if (lab.textContent !== text) { lab.textContent = text; }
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
      {!drawn && props.cabinet && <p className="absolute inset-x-0 top-1/2 text-center text-mute">Stocking the machine…</p>}
      <div ref={overlay} className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity ${drawn ? "" : "opacity-0"}`} aria-hidden />
    </div>
  );
}
