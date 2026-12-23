import { create } from "zustand";
import type { AimInput, BallsMessage, OnlineGame, PetakRoundMessage, PetakVisiblePlayer, RoomInfo } from "@/shared/protocol";

export type ConnectionStatus = "idle" | "connecting" | "connected" | "reconnecting";

interface OnlineState {
  /** The game the lobby screen is for. */
  game: OnlineGame;
  /** Room code from an invite link. */
  invite: string;
  status: ConnectionStatus;
  error: string;
  room: RoomInfo | null;
  seat: number;
  petak: PetakRoundMessage | null;
  /** `performance.now()` at which the running clock hits zero; 0 = stopped. */
  deadline: number;
}

export const useOnline = create<OnlineState>()(() => ({
  game: "kelereng",
  invite: "",
  status: "idle",
  error: "",
  room: null,
  seat: 0,
  petak: null,
  deadline: 0,
}));

/** High-rate data read by the 3D scene every frame; deliberately outside React. */
export const netData = {
  balls: [] as { at: number; data: BallsMessage }[],
  aim: null as { seat: number; aim: AimInput } | null,
  positions: new Map<number, PetakVisiblePlayer>(),
  /** Set while we wait for the server to confirm our shot. */
  shotSent: false,
  reset() {
    this.balls = [];
    this.aim = null;
    this.positions = new Map();
    this.shotSent = false;
  },
};
