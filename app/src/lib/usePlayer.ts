"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import type { Keypair } from "@solana/web3.js";
import { type AppSigner, type Profile, PROGRAM_ID, decodeProfile, erPublic, keypairSigner, playerPda, readWallet } from "./chain";
import { createBurner, loadBurner, loadSession } from "./burner";
import { chainNow } from "./market";

type Chain = { loaded: boolean; delegated: boolean; profile: Profile | null; sol: number; tokens: bigint[] };
const NONE: Chain = { loaded: false, delegated: false, profile: null, sol: 0, tokens: [0n, 0n, 0n, 0n] };
const GUEST = "clawstreet.guest";

/** Who is playing: a connected wallet or the guest wallet, its profile, and the key that signs moves. */
export function usePlayer() {
  const wallet = useWallet();
  const [burner, setBurner] = useState<Keypair | null>(null);
  const [chain, setChain] = useState<Chain>(NONE);

  useEffect(() => { if (localStorage.getItem(GUEST) === "1") setBurner(loadBurner()); }, []);

  const signer: AppSigner | null = useMemo(() => {
    if (burner) return keypairSigner(burner);
    const { publicKey, signTransaction, signAllTransactions, signMessage } = wallet;
    return publicKey && signTransaction && signAllTransactions && signMessage ? { publicKey, signTransaction, signAllTransactions, signMessage } : null;
  }, [burner, wallet]);
  const me = signer?.publicKey.toBase58() ?? null;

  const refresh = useCallback(async () => {
    if (!me || !signer) return;
    try {
      const w = signer.publicKey;
      const a = await readWallet(w);
      const delegated = !!a.profile && !a.profile.owner.equals(PROGRAM_ID);
      const live = delegated ? await erPublic.getAccountInfo(playerPda(w)) : a.profile;
      setChain({ loaded: true, delegated, profile: live ? decodeProfile(live.data) : null, sol: a.sol, tokens: a.tokens });
    } catch { /* keep the last known state; the next poll retries */ }
  }, [me]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setChain(NONE);
    void refresh();
    const t = setInterval(() => void refresh(), 4000);
    return () => clearInterval(t);
  }, [refresh]);

  // The session key signs play and trades. A guest wallet can sign them itself if its session has lapsed.
  const sessionKey = chain.profile?.sessionKey;
  const actor: AppSigner | null = useMemo(() => {
    if (!me || !chain.delegated) return null;
    const s = loadSession(me);
    if (s && s.kp.publicKey.toBase58() === sessionKey && s.expires > chainNow() + 30) return keypairSigner(s.kp);
    return burner ? keypairSigner(burner) : null;
  }, [me, chain.delegated, sessionKey, burner]);

  const enterAsGuest = () => {
    const kp = loadBurner() ?? createBurner();
    localStorage.setItem(GUEST, "1");
    setBurner(kp);
    return keypairSigner(kp);
  };
  const leave = () => {
    if (burner) { localStorage.setItem(GUEST, "0"); setBurner(null); } else void wallet.disconnect();
  };
  return { wallet, guest: !!burner, signer, me, actor, refresh, enterAsGuest, leave, ...chain };
}
