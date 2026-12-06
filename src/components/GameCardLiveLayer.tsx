import { motion } from 'motion/react';
import type { GameId } from '../games/markingSchemes';
import type { QualityTier } from '../lib/quality';

interface GameCardLiveLayerProps {
  gameId: GameId;
  active: boolean;
  quality?: QualityTier;
}

export function GameCardLiveLayer({ gameId, active, quality = 'high' }: GameCardLiveLayerProps) {
  if (quality === 'potato' || (quality === 'low' && !active)) {
    return null;
  }
  if (gameId === 'kelu-adventure') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <motion.div
          animate={{
            opacity: active ? [0.22, 0.45, 0.22] : [0.1, 0.22, 0.1],
            x: active ? [-12, 18, -12] : [-6, 8, -6],
          }}
          transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-10 left-1/4 w-28 h-[150%] rotate-18 bg-gradient-to-b from-[#FDE047]/35 via-[#FACC15]/12 to-transparent blur-md"
        />

        <motion.div
          animate={{
            y: active ? [-5, 4, -5] : [-2, 2, -2],
            scale: active ? 1.07 : 1,
          }}
          transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-3 right-3 flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#080E1C]/80 border border-[#FACC15]/45"
        >
          <span className="font-display text-[10px] font-extrabold text-[#FEF08A]">Kelu</span>
          <svg width="18" height="12" viewBox="0 0 24 16" fill="none">
            <path
              d="M3 12.5C8.5 14.5 17.5 11.5 21 3.5C19.5 1.8 18 2.2 16.8 4.4C14 8.4 9 9.8 4 9.6C2.4 9.6 1.8 11.8 3 12.5Z"
              fill="#FACC15"
              stroke="#080E1C"
              strokeWidth="1.2"
            />
          </svg>
        </motion.div>

        {[
          { left: '16%', top: '65%', delay: 0 },
          { left: '44%', top: '32%', delay: 0.9 },
          { left: '72%', top: '68%', delay: 1.5 },
        ].map((dot, idx) => (
          <motion.span
            key={idx}
            style={{ left: dot.left, top: dot.top }}
            animate={{
              y: [-6, 6, -6],
              opacity: active ? [0.35, 1, 0.35] : [0.2, 0.65, 0.2],
            }}
            transition={{ duration: 2.4 + idx * 0.5, delay: dot.delay, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute w-1.5 h-1.5 rounded-full bg-[#FDE047] shadow-[0_0_8px_#FDE047]"
          />
        ))}
      </div>
    );
  }

  if (gameId === 'sachins-drive') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {[
          { top: '26%', delay: 0, dur: active ? 1.0 : 2.0, width: '38%' },
          { top: '54%', delay: 0.45, dur: active ? 0.85 : 1.7, width: '48%' },
          { top: '76%', delay: 0.85, dur: active ? 1.15 : 2.2, width: '34%' },
        ].map((line, idx) => (
          <motion.div
            key={idx}
            style={{ top: line.top, width: line.width }}
            animate={{
              x: ['-120%', '260%'],
              opacity: active ? [0, 0.88, 0] : [0, 0.42, 0],
            }}
            transition={{
              duration: line.dur,
              delay: line.delay,
              repeat: Infinity,
              ease: 'linear',
            }}
            className="absolute left-0 h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#FB923C] to-[#FEF08A]"
          />
        ))}

        <div className="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-lg bg-[#080E1C]/85 border border-[#FB923C]/45 text-[10px] font-mono font-bold text-[#FDBA74] tracking-tight">
          SACHIN · INFINITE WORLD TOUR
        </div>
      </div>
    );
  }

  if (gameId === 'atharva-mendhak') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <motion.div
          animate={{ scale: active ? [0.85, 1.55] : [0.9, 1.3], opacity: [0.55, 0] }}
          transition={{ duration: active ? 1.8 : 2.8, repeat: Infinity, ease: 'easeOut' }}
          className="absolute bottom-6 left-8 w-16 h-16 rounded-full border-2 border-[#BEF264]/70"
        />
        <motion.div
          animate={{ y: active ? [-5, 4, -5] : [-2, 2, -2] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-[#080E1C]/82 border border-[#84CC16]/50 text-[10px] font-display font-extrabold text-[#BEF264]"
        >
          RIBBIT · ATHARVA
        </motion.div>
        {[
          { left: '24%', top: '34%', delay: 0 },
          { left: '66%', top: '42%', delay: 0.7 },
          { left: '50%', top: '68%', delay: 1.3 },
        ].map((dot, idx) => (
          <motion.span
            key={idx}
            style={{ left: dot.left, top: dot.top }}
            animate={{
              x: [-6, 8, -6],
              y: [-5, 5, -5],
              opacity: active ? [0.4, 1, 0.4] : [0.25, 0.7, 0.25],
            }}
            transition={{ duration: 2.1 + idx * 0.4, delay: dot.delay, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute w-1.5 h-1.5 rounded-full bg-[#FACC15] shadow-[0_0_8px_#FACC15]"
          />
        ))}
      </div>
    );
  }

  if (gameId === 'rudra-maid') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <motion.span
          animate={{
            y: active ? [8, -14] : [4, -8],
            opacity: active ? [0, 1, 0] : [0, 0.75, 0],
          }}
          transition={{ duration: active ? 1.6 : 2.6, repeat: Infinity, ease: 'easeOut' }}
          className="absolute top-4 right-3 font-display text-xs font-extrabold tracking-tight text-[#F9A8D4] drop-shadow-[0_2px_6px_rgba(8,14,28,0.95)]"
        >
          NYAA~!
        </motion.span>
        {[
          { left: '18%', bottom: '20%', delay: 0 },
          { left: '52%', bottom: '16%', delay: 0.6 },
          { left: '78%', bottom: '26%', delay: 1.2 },
        ].map((spark, idx) => (
          <motion.span
            key={idx}
            style={{ left: spark.left, bottom: spark.bottom }}
            animate={{
              y: [0, -34],
              scale: [0.8, 1.25, 0.8],
              opacity: active ? [0, 0.95, 0] : [0, 0.55, 0],
            }}
            transition={{ duration: 2.2 + idx * 0.35, delay: spark.delay, repeat: Infinity, ease: 'easeOut' }}
            className={`absolute w-2 h-2 rounded-full ${
              idx % 2 === 0
                ? 'bg-[#F472B6] shadow-[0_0_10px_#F472B6]'
                : 'bg-[#FDE047] shadow-[0_0_10px_#FDE047]'
            }`}
          />
        ))}
      </div>
    );
  }

  if (gameId === 'modi-chaiwala') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {[
          { left: '22%', bottom: '12%', delay: 0 },
          { left: '46%', bottom: '10%', delay: 0.5 },
          { left: '72%', bottom: '14%', delay: 1.0 },
        ].map((bubble, idx) => (
          <motion.span
            key={idx}
            style={{ left: bubble.left, bottom: bubble.bottom }}
            animate={{
              y: [0, -38],
              opacity: active ? [0, 0.9, 0] : [0, 0.5, 0],
            }}
            transition={{ duration: active ? 1.8 + idx * 0.3 : 2.8 + idx * 0.3, delay: bubble.delay, repeat: Infinity, ease: 'easeOut' }}
            className={`absolute w-2 h-2 rounded-full ${
              idx === 1
                ? 'bg-[#FACC15] shadow-[0_0_8px_#FACC15]'
                : 'bg-[#84CC16] shadow-[0_0_8px_#84CC16]'
            }`}
          />
        ))}
        <div className="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-lg bg-[#080E1C]/86 border border-[#84CC16]/50 text-[10px] font-mono font-bold text-[#BEF264] tracking-tight">
          SEWAGE BIO-GAS CHAI
        </div>
      </div>
    );
  }

  if (gameId === 'vivek-exercise') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <motion.span
          animate={{
            y: active ? [8, -14] : [4, -8],
            opacity: active ? [0, 1, 0] : [0, 0.75, 0],
          }}
          transition={{ duration: active ? 1.5 : 2.5, repeat: Infinity, ease: 'easeOut' }}
          className="absolute top-4 right-3 font-display text-xs font-extrabold tracking-tight text-[#22D3EE] drop-shadow-[0_2px_6px_rgba(8,14,28,0.95)]"
        >
          PR GAINZ!
        </motion.span>
        <div className="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-lg bg-[#080E1C]/86 border border-[#22D3EE]/50 text-[10px] font-mono font-bold text-[#67E8F9] tracking-tight">
          VIVEK · 4-WAY GYM SMASH
        </div>
      </div>
    );
  }

  if (gameId === 'tanishq-andhbhakt') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {[
          { left: '20%', bottom: '18%', delay: 0 },
          { left: '54%', bottom: '12%', delay: 0.6 },
          { left: '78%', bottom: '20%', delay: 1.2 },
        ].map((petal, idx) => (
          <motion.span
            key={idx}
            style={{ left: petal.left, bottom: petal.bottom }}
            animate={{
              y: [0, -38],
              opacity: active ? [0, 0.95, 0] : [0, 0.55, 0],
            }}
            transition={{ duration: 2.2 + idx * 0.3, delay: petal.delay, repeat: Infinity, ease: 'easeOut' }}
            className="absolute w-2 h-2 rounded-full bg-[#FF6B00] shadow-[0_0_10px_#FF6B00]"
          />
        ))}
        <div className="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-lg bg-[#080E1C]/86 border border-[#FF6B00]/55 text-[10px] font-mono font-bold text-[#FDBA74] tracking-tight">
          LOTUS SKY RALLY
        </div>
      </div>
    );
  }

  if (gameId === 'spandan-coder') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <motion.span
          animate={{
            opacity: active ? [0.4, 1, 0.4] : [0.25, 0.7, 0.25],
          }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-4 right-3 px-2 py-0.5 rounded bg-[#080E1C]/88 border border-[#A855F7]/50 font-mono text-[10px] font-bold text-[#E9D5FF]"
        >
          git push --prod
        </motion.span>
        <div className="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-lg bg-[#080E1C]/86 border border-[#A855F7]/50 text-[10px] font-mono font-bold text-[#C084FC] tracking-tight">
          3AM BUG-SQUASH DEFENSE
        </div>
      </div>
    );
  }

  // hanish-trees
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <motion.span
        animate={{
          y: active ? [10, -14] : [5, -8],
          opacity: active ? [0, 1, 0] : [0, 0.7, 0],
        }}
        transition={{ duration: active ? 1.8 : 3.0, repeat: Infinity, ease: 'easeOut' }}
        className="absolute top-5 right-3 font-display text-xs font-extrabold tracking-tight text-[#34D399] drop-shadow-[0_2px_6px_rgba(8,14,28,0.95)]"
      >
        HANISH!!
      </motion.span>

      {[
        { left: '18%', bottom: '18%', delay: 0 },
        { left: '48%', bottom: '12%', delay: 0.7 },
        { left: '76%', bottom: '22%', delay: 1.4 },
        { left: '62%', bottom: '35%', delay: 2.0 },
      ].map((spore, idx) => (
        <motion.span
          key={idx}
          style={{ left: spore.left, bottom: spore.bottom }}
          animate={{
            y: [0, -40],
            x: [0, idx % 2 === 0 ? 8 : -8, 0],
            opacity: active ? [0, 0.95, 0] : [0, 0.55, 0],
          }}
          transition={{
            duration: active ? 2.1 + idx * 0.35 : 3.4 + idx * 0.4,
            delay: spore.delay,
            repeat: Infinity,
            ease: 'easeOut',
          }}
          className={`absolute w-1.5 h-1.5 rounded-full ${
            idx % 2 === 0
              ? 'bg-[#34D399] shadow-[0_0_8px_#34D399]'
              : 'bg-[#7DD3FC] shadow-[0_0_8px_#7DD3FC]'
          }`}
        />
      ))}
    </div>
  );
}
