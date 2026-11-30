import { useId, type CSSProperties } from "react";
import { COCOTTE_SHAPES } from "./cocotte-paths";
import "./cocotte.css";

/**
 * Cocotte, la mascotte (ESSAI design-tests) : la cocotte du logo (tracés d'origine, couleurs
 * d'origine) avec de petits bras et de petites jambes. Chaque partie est un groupe distinct,
 * animé en CSS (transform uniquement), avec ses origines aux épaules et aux hanches.
 */

export type CocotteState = "apparition" | "repos" | "marche" | "coucou" | "saut" | "retrait" | "danse" | "plonge" | "mange";

/** Repère du dessin : celui du fichier plav-cocotte.svg, élargi pour les membres. */
export const COCOTTE_BOX = { x: 260, y: -110, w: 1300, h: 1430 };
/** Centre du corps (pour aligner la mascotte sur la cocotte du titre). */
export const COCOTTE_BODY = { cx: 960, cy: 540, size: 995 };

const TILT = -10; // inclinaison du corps dans les poses (degrés)
const LIMB = "#42111E"; // bordeaux 800
const STROKE = 70; // ~7 % de la largeur du corps
const HAND = 44;

/** Point du corps après l'inclinaison (rotation autour du centre). */
function tilt(x: number, y: number) {
  const a = (TILT * Math.PI) / 180;
  const dx = x - COCOTTE_BODY.cx;
  const dy = y - COCOTTE_BODY.cy;
  return {
    x: COCOTTE_BODY.cx + dx * Math.cos(a) - dy * Math.sin(a),
    y: COCOTTE_BODY.cy + dx * Math.sin(a) + dy * Math.cos(a),
  };
}

// Hanches : sur le bord bas de la cocotte (entre ~(812, 808) et la pointe ~(1072, 1018)), après inclinaison
const HIP_L = tilt(862, 848);
const HIP_R = tilt(1040, 990);
const GROUND = 1215;
const FOOT = 82;

// Épaules (repère du corps, avant inclinaison : les bras suivent le corps)
const SHOULDER_L = { x: 520, y: 652 };
const SHOULDER_R = { x: 1395, y: 352 };

// ── État « mange » : un cookie dans la main gauche (bandeau cookies) ──
// Couleurs de la charte : jaune 300 (pâte), jaune 500 (contour), bordeaux 800 (pépites).
const COOKIE_FILL = "#E8B332";
const COOKIE_EDGE = "#9D7322";
// Repère du bras (origine = épaule gauche) : main et centre du cookie, bras baissé.
const EAT_HAND = { x: -30, y: 265 };
const EAT_COOKIE = { x: -40, y: 370 };
const COOKIE_R = 120;
const PIPS = [[-48, -52], [38, -64], [66, 8], [-66, 22], [-5, 2], [18, 70]] as const;
// Encoches des bouchées (repère du cookie), du côté du corps quand le bras est levé.
const BITES = [
  { x: -16, y: 124, r: 54 },
  { x: 64, y: 109, r: 54 },
  { x: -90, y: 88, r: 64 },
] as const;
// Point de bouchée (au niveau de l'étoile), d'où tombent les miettes, après inclinaison.
const BITE_POINT = tilt(950, 432);
const CRUMBS = [[-34, 0, 30], [10, 16, 24], [40, -8, 20]] as const;

export function Cocotte({
  state = "repos",
  flip = false,
  scrub = false,
  paused = false,
  className = "",
  style,
}: {
  state?: CocotteState;
  /** true : regarde vers la gauche (retournée horizontalement). */
  flip?: boolean;
  /** Pas pilotés de l'extérieur (révélation du titre) : les animations CSS des membres sont coupées. */
  scrub?: boolean;
  /** Met les animations en pause (onglet masqué). */
  paused?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const maskId = `ck-bites-${useId().replace(/:/g, "")}`;
  const eating = state === "mange";
  return (
    <svg
      viewBox={`${COCOTTE_BOX.x} ${COCOTTE_BOX.y} ${COCOTTE_BOX.w} ${COCOTTE_BOX.h}`}
      className={`ck ck--${state} ${flip ? "ck--flip" : ""} ${scrub ? "ck--scrub" : ""} ${paused ? "ck--paused" : ""} ${className}`}
      style={style}
      aria-hidden="true"
      focusable="false"
    >
      <g className="ck-fig">
        {/* Jambes (derrière le corps), pieds en « L » tournés vers la droite */}
        <g className="ck-leg ck-leg-l">
          <path
            d={`M${HIP_L.x} ${HIP_L.y} L${HIP_L.x} ${GROUND} L${HIP_L.x + FOOT} ${GROUND}`}
            fill="none" stroke={LIMB} strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round"
          />
        </g>
        <g className="ck-leg ck-leg-r">
          <path
            d={`M${HIP_R.x} ${HIP_R.y} L${HIP_R.x} ${GROUND} L${HIP_R.x + FOOT} ${GROUND}`}
            fill="none" stroke={LIMB} strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round"
          />
        </g>

        {/* Corps + bras, inclinés ensemble */}
        <g transform={`rotate(${TILT} ${COCOTTE_BODY.cx} ${COCOTTE_BODY.cy})`}>
          <g className="ck-sway">
            {/* Bras gauche : depuis le pétale de gauche, à l'horizontale vers l'extérieur */}
            <g className="ck-arm ck-arm-l">
              <path d={`M${SHOULDER_L.x} ${SHOULDER_L.y} L${SHOULDER_L.x - 200} ${SHOULDER_L.y}`} fill="none" stroke={LIMB} strokeWidth={STROKE} strokeLinecap="round" />
              <circle cx={SHOULDER_L.x - 215} cy={SHOULDER_L.y} r={HAND} fill={LIMB} />
            </g>
            {/* Bras droit : depuis le pétale en haut à droite, en courbe vers le haut */}
            <g className="ck-arm ck-arm-r">
              <path
                d={`M${SHOULDER_R.x} ${SHOULDER_R.y} Q${SHOULDER_R.x + 120} ${SHOULDER_R.y - 40} ${SHOULDER_R.x + 110} ${SHOULDER_R.y - 210}`}
                fill="none" stroke={LIMB} strokeWidth={STROKE} strokeLinecap="round"
              />
              <circle cx={SHOULDER_R.x + 110} cy={SHOULDER_R.y - 228} r={HAND} fill={LIMB} />
            </g>
            {/* Corps : tracés d'origine de plav-cocotte.svg */}
            <g className="ck-body">
              {COCOTTE_SHAPES.map((s, i) =>
                s.tag === "path" ? <path key={i} d={s.data} fill={s.fill} /> : <polygon key={i} points={s.data} fill={s.fill} />,
              )}
            </g>
            {/* État « mange » : bras devant le corps qui porte le cookie jusqu'à l'étoile */}
            {eating && (
              <g transform={`translate(${SHOULDER_L.x} ${SHOULDER_L.y})`}>
                <g className="ck-eat-arm">
                  <path
                    d={`M0 0 Q-55 135 ${EAT_HAND.x} ${EAT_HAND.y}`}
                    fill="none" stroke={LIMB} strokeWidth={STROKE} strokeLinecap="round"
                  />
                  <g transform={`translate(${EAT_COOKIE.x} ${EAT_COOKIE.y})`}>
                    <g className="ck-cookie">
                      <mask id={maskId} maskUnits="userSpaceOnUse" x={-160} y={-160} width={320} height={320}>
                        <rect x={-160} y={-160} width={320} height={320} fill="#fff" />
                        {BITES.map((b, i) => (
                          <circle key={i} className={`ck-bite ck-bite-${i + 1}`} cx={b.x} cy={b.y} r={b.r} fill="#000" />
                        ))}
                      </mask>
                      <g mask={`url(#${maskId})`}>
                        <circle r={COOKIE_R} fill={COOKIE_FILL} stroke={COOKIE_EDGE} strokeWidth={12} />
                        {PIPS.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={16} fill={LIMB} />)}
                      </g>
                    </g>
                  </g>
                  <circle cx={EAT_HAND.x} cy={EAT_HAND.y} r={HAND} fill={LIMB} />
                </g>
              </g>
            )}
          </g>
        </g>
        {/* Miettes : tombent du point de bouchée, à la verticale */}
        {eating && (
          <g transform={`translate(${BITE_POINT.x} ${BITE_POINT.y})`}>
            {CRUMBS.map(([x, y, r], i) => (
              <circle key={i} className={`ck-crumb ck-crumb-${i + 1}`} cx={x} cy={y} r={r} fill={COOKIE_FILL} stroke={COOKIE_EDGE} strokeWidth={8} />
            ))}
          </g>
        )}
      </g>
    </svg>
  );
}
