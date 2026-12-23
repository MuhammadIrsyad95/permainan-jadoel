import { create } from "zustand";
import { firebaseEnabled } from "@/lib/firebase/config";

export type AccountStatus = "disabled" | "loading" | "ready" | "error";

interface AccountState {
  status: AccountStatus;
  uid: string;
  /** Millisecond timestamp; 0 until a profile exists. */
  joinedAt: number;
  /** True on a first visit, until a nickname has been saved or skipped. */
  needsNickname: boolean;
  error: string;
  online: boolean;
}

export const useAccount = create<AccountState>()(() => ({
  status: firebaseEnabled ? "loading" : "disabled",
  uid: "",
  joinedAt: 0,
  needsNickname: false,
  error: "",
  online: true,
}));
