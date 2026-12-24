"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { controls } from "@/game/controls/controlState";
import { useIsTouch } from "@/hooks/useDevice";
import { beginMatch } from "@/lib/begin";
import { useGame } from "@/store/game";
import { useProgress } from "@/store/progress";
import { useSettings } from "@/store/settings";
import { getShooter } from "@/config/marbles";

interface Step {
  title: string;
  desktop: string;
  touch: string;
  /** Watched every 200 ms; the step advances by itself once true. Without it, a button advances. */
  done?: (start: Snapshot) => boolean;
}

const snapshot = () => {
  const { topView, match } = useGame.getState();
  return { topView, shots: match.shotsTaken, angle: controls.standAngle, radius: controls.standRadius, aim: controls.aimOffset };
};
type Snapshot = ReturnType<typeof snapshot>;

const STEPS: Step[] = [
  {
    title: "Gacoanmu",
    desktop: "Gacoan adalah kelereng andalanmu. Pilih sebelum bertanding: yang berat menabrak lebih keras, yang kecil melesat lebih jauh.",
    touch: "Gacoan adalah kelereng andalanmu. Pilih sebelum bertanding: yang berat menabrak lebih keras, yang kecil melesat lebih jauh.",
  },
  {
    title: "Gerakkan kamera",
    desktop: "Tekan C atau tombol mata di kanan atas untuk melihat dari atas.",
    touch: "Ketuk tombol mata di kanan atas untuk melihat dari atas.",
    done: (start) => useGame.getState().topView !== start.topView,
  },
  {
    title: "Berjalan",
    desktop: "Tekan W A S D untuk berjalan mengelilingi lingkaran. Kamera ikut bergerak.",
    touch: "Geser joystick kiri untuk berjalan mengelilingi lingkaran. Kamera ikut bergerak.",
    done: (start) => Math.abs(controls.standAngle - start.angle) > 0.35 || Math.abs(controls.standRadius - start.radius) > 0.6,
  },
  {
    title: "Membidik",
    desktop: "Gerakkan mouse (atau Q / E) untuk memutar arah. Garis titik menunjukkan jalur, panah kuning arah kelereng yang tersenggol.",
    touch: "Sentuh layar lalu geser ke arah berlawanan dari sasaran, seperti ketapel. Geser kembali ke titik awal untuk batal.",
    done: (start) => Math.abs(controls.aimOffset - start.aim) > 0.12,
  },
  {
    title: "Atur tenaga",
    desktop: "Tahan klik kiri atau Spasi. Meteran naik turun; lihat angkanya di bawah. Klik kanan untuk batal.",
    touch: "Makin jauh jarimu ditarik, makin besar tenaganya. Lihat meteran di bawah.",
    done: (start) => controls.power > 0.25 || useGame.getState().match.shotsTaken > start.shots,
  },
  {
    title: "Sentil!",
    desktop: "Lepaskan klik atau Spasi untuk menyentil. Coba keluarkan satu kelereng dari garis.",
    touch: "Lepaskan jarimu untuk menyentil. Coba keluarkan satu kelereng dari garis.",
    done: (start) => useGame.getState().match.shotsTaken > start.shots && useGame.getState().phase !== "rolling",
  },
  {
    title: "Membaca hasil",
    desktop: "Skormu ada di kiri atas. Kelereng yang keluar garis jadi milikmu; kelereng emas bernilai lebih. 'Sisa' adalah kelereng di dalam garis.",
    touch: "Skormu ada di kiri atas. Kelereng yang keluar garis jadi milikmu; kelereng emas bernilai lebih. 'Sisa' adalah kelereng di dalam garis.",
  },
  {
    title: "Giliran tambahan",
    desktop: "Jika ada kelereng keluar DAN gacoanmu berhenti di luar garis, kamu menyentil lagi tanpa mengurangi jatah. Tombol ? (atau H) membuka bantuan kapan saja.",
    touch: "Jika ada kelereng keluar DAN gacoanmu berhenti di luar garis, kamu menyentil lagi tanpa mengurangi jatah. Tombol ? membuka bantuan kapan saja.",
  },
];

export function Tutorial() {
  const [index, setIndex] = useState(0);
  const touch = useIsTouch();
  const shooter = useSettings((s) => s.shooter);
  const step = STEPS[index];
  const last = index === STEPS.length - 1;

  useEffect(() => {
    const done = STEPS[index].done;
    if (!done) return;
    const start = snapshot();
    const timer = setInterval(() => {
      if (done(start)) setIndex((i) => Math.min(i + 1, STEPS.length - 1));
    }, 200);
    return () => clearInterval(timer);
  }, [index]);

  const finish = () => {
    useProgress.getState().finishTutorial();
    const { afterTutorial, go } = useGame.getState();
    useGame.setState({ afterTutorial: null });
    if (afterTutorial) void beginMatch(afterTutorial);
    else go("modes");
  };

  return (
    <div className="safe-area pointer-events-none absolute inset-x-0 top-24 flex justify-center px-3 short:top-2 short:px-40">
      <div role="dialog" aria-label="Tutorial" className="pointer-events-auto w-full max-w-sm rounded-2xl border-3 border-[#c79550] bg-cream/95 p-3 text-center shadow-xl short:max-w-xs short:p-2">
        <p className="text-[10px] font-extrabold text-wood/60 uppercase">
          Tutorial {index + 1}/{STEPS.length}
        </p>
        <h2 className="font-display text-xl text-wood short:text-base">{step.title}</h2>
        <p className="text-sm font-semibold text-wood/85 short:text-xs">{touch ? step.touch : step.desktop}</p>
        {index === 0 && <p className="mt-1 text-xs font-extrabold text-[#c4572f]">Gacoanmu sekarang: {getShooter(shooter).name}</p>}
        <div className="mt-2 flex justify-center gap-2 short:mt-1">
          <Button variant="ghost" className="py-1 text-sm" onClick={finish}>
            Lewati
          </Button>
          <Button variant="green" className="py-1 text-sm" onClick={() => (last ? finish() : setIndex(index + 1))}>
            {last ? "Selesai" : step.done ? "Berikutnya" : "Mengerti"}
          </Button>
        </div>
      </div>
    </div>
  );
}
