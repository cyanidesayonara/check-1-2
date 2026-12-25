// What is painted on everybody's clothes.

import type { CharacterLook, WearName } from '../sim/roster.ts';
import { type G, SQ, X, Y, WIDE, LX, hexCss, speck, line, fill, dot, seam, button, word, pocket, lapels, scatter, scales, bands } from './brushes.ts';
import { DISPLAY_FONT } from './materials.ts';

export interface Print {
  front?: (g: G) => void;
  back?: (g: G) => void;
  sleeve?: (g: G) => void;
  leg?: (g: G) => void;
  all?: (g: G) => void;
}

/** What is painted on each kind of clothes. */
export const PRINTS: Record<WearName, (look: CharacterLook) => Print> = {
  glam: () => {
    const gold = 'rgba(255,238,190,0.85)';
    const stars = (g: G) => scatter(70, (x, y, i) => dot(g, gold, x, y, 1.5 + speck(i, 3) * 3));
    return {
      all: stars,
      front: (g) => {
        for (const s of [-1, 1]) {
          for (let i = 0; i < 22; i++) dot(g, '#fff1c4', X(s * (0.105 - i * 0.0046)), Y(0.62 - i * 0.0135), 4);
          line(g, gold, 5, X(s * 0.13), Y(0.6), X(s * 0.05), Y(0.2), X(s * 0.12), Y(0.02));
        }
      },
      leg: (g) => {
        for (const r of [0.03, 0.09]) line(g, gold, 5, LX(r), 30, LX(r), SQ);
        fill(g, 'rgba(255,255,255,0.35)', LX(0), 340, LX(0.36), SQ, LX(0), SQ);
      },
    };
  },
  sequins: (o) => ({ all: (g) => scales(g, 9, (i) => hexCss(o.shirt, 0.62 + speck(i, 4) * 0.75), 'rgba(60,30,0,0.3)') }),
  leather: () => ({
    front: (g) => {
      for (const s of [-1, 1]) {
        line(g, 'rgba(255,255,255,0.16)', 3, X(s * 0.05), Y(0.44), X(s * 0.02), Y(0.02));
        pocket(g, s * 0.1 - 0.035, 0.18);
      }
      for (let i = 0; i < 26; i++) line(g, i % 2 ? '#d9d9e2' : '#77777f', 3, X(-0.007), Y(0.44 - i * 0.018), X(0.007), Y(0.44 - i * 0.018));
      line(g, '#c9c9d4', 4, X(-0.15), Y(0.38), X(-0.07), Y(0.33));
    },
    back: (g) => {
      seam(g, X(-0.2), Y(0.44), X(0.2), Y(0.44));
      word(g, 'BLAZE', X(0), Y(0.27), 64, '#e2541e', DISPLAY_FONT);
    },
    sleeve: (g) => {
      for (const y of [440, 462, 484]) line(g, 'rgba(255,255,255,0.2)', 3, 0, y, SQ, y);
    },
    leg: (g) => seam(g, LX(0.03), 0, LX(0.03), SQ),
  }),
  tails: (o) => ({
    all: (g) => scales(g, 7, (i) => hexCss(o.shirt, 0.55 + speck(i, 4) * 0.7), 'rgba(20,20,50,0.25)'),
    front: (g) => {
      lapels(g, '#8d93a8', '#f0ebe0', 0.16);
      for (let i = 0; i < 5; i++)
        line(g, 'rgba(0,0,0,0.18)', 5, X(-0.06 + i * 0.006), Y(0.52 - i * 0.075), X(0), Y(0.5 - i * 0.075), X(0.06 - i * 0.006), Y(0.52 - i * 0.075));
      for (const u of [0.1, 0.03]) button(g, X(0.035), Y(u), '#d9a93b', 7);
    },
  }),
  knit: () => {
    const zig = (g: G) => {
      for (const [y, c] of [
        [150, '#f0c04a'],
        [186, '#e2571e'],
        [222, '#f2ecdc'],
        [330, '#8a2f6a'],
        [366, '#f0c04a'],
      ] as const) {
        const pts: number[] = [];
        for (let x = 0; x <= SQ; x += 16) pts.push(x, y + ((x / 16) % 2 ? 9 : -9));
        line(g, c, 11, ...pts);
      }
    };
    return {
      front: zig,
      back: zig,
      sleeve: zig,
      leg: (g) =>
        scatter(26, (x, y, i) => {
          for (let p = 0; p < 5; p++) dot(g, ['#f0c04a', '#e88fb0', '#7fd0c0'][i % 3]!, x + Math.cos(p * 1.257) * 11, y + Math.sin(p * 1.257) * 9, 5, 1);
          dot(g, '#fff6df', x, y, 4, 1);
        }),
    };
  },
  robe: () => {
    const sky = (g: G) =>
      scatter(34, (x, y, i) => {
        if (i % 5 === 0) {
          dot(g, '#f0c04a', x, y, 15, 1.2);
          dot(g, hexCss(0x2b2f86), x + 8, y - 4, 13, 1.2);
          return;
        }
        const [r, pts] = [7 + speck(i, 5) * 9, [] as number[]];
        for (let p = 0; p < 10; p++) {
          const a = (p / 10) * Math.PI * 2 - Math.PI / 2;
          const q = p % 2 ? r * 0.42 : r;
          pts.push(x + Math.cos(a) * q * 1.2, y + Math.sin(a) * q);
        }
        fill(g, i % 2 ? '#f0c04a' : '#dfe0f4', ...pts);
      });
    return { all: sky, sleeve: (g) => line(g, '#f0c04a', 26, 0, 470, SQ, 470), leg: (g) => line(g, '#f0c04a', 22, 0, 440, SQ, 440) };
  },
  bandtee: () => ({
    front: (g) => {
      word(g, 'WET', X(0), Y(0.38), 62, '#f2ecdc', DISPLAY_FONT);
      word(g, 'CEMENT', X(0), Y(0.29), 50, '#f0c21a', DISPLAY_FONT);
      word(g, 'farewell tour 3 of 9', X(0), Y(0.245), 17, '#f2ecdc');
    },
    back: (g) => {
      for (let i = 0; i < 9; i++)
        line(g, 'rgba(242,236,220,0.55)', 5, X(-0.07 + speck(i, 2) * 0.03), Y(0.42 - i * 0.033), X(0.07 - speck(i, 3) * 0.03), Y(0.42 - i * 0.033));
    },
    leg: (g) => {
      for (const [x, y] of [
        [0.62, 222],
        [0.5, 150],
      ] as const)
        for (let i = 0; i < 9; i++) line(g, i % 2 ? '#8a5a40' : '#c9c4bd', 3, LX(x) - 40 + speck(i, 1) * 12, y + i * 5, LX(x) + 36 - speck(i, 2) * 12, y + i * 5);
    },
  }),
  vest: () => ({
    front: (g) => {
      for (const x of [-0.045, 0.045]) line(g, 'rgba(0,0,0,0.1)', 3, X(x), Y(0.6), X(x * 0.6), Y(-0.1));
      for (const [x, y, r] of [
        [0.07, 0.24, 13],
        [0.1, 0.215, 7],
        [-0.03, 0.12, 9],
      ] as const)
        dot(g, 'rgba(150,84,28,0.4)', X(x), Y(y), r);
      for (let i = 0; i < 3; i++) button(g, X(0), Y(0.52 - i * 0.045), '#cfc6b2', 5);
    },
    leg: (g) => {
      seam(g, LX(0.04), 0, LX(0.04), SQ);
      fill(g, 'rgba(255,255,255,0.12)', LX(0.4), 190, LX(0.8), 190, LX(0.78), 262, LX(0.42), 262);
    },
  }),
  turtleneck: () => ({
    front: (g) => {
      line(g, '#c9c4b4', 3, X(-0.05), Y(0.6), X(-0.03), Y(0.42), X(0), Y(0.36), X(0.03), Y(0.42), X(0.05), Y(0.6));
      dot(g, '#d9a93b', X(0), Y(0.35), 11);
      dot(g, '#7a4a12', X(0), Y(0.35), 5);
    },
    leg: (g) => {
      for (let x = 20; x < SQ; x += 34) line(g, 'rgba(220,220,235,0.14)', 2, x, 0, x, SQ);
    },
  }),
  funky: () => {
    const swirl = (g: G) =>
      scatter(30, (x, y, i) => {
        const c = ['#7a2f1a', '#e8862a', '#f2ddb0'][i % 3]!;
        dot(g, c, x, y, 26, 1.3);
        dot(g, ['#e8862a', '#f2ddb0', '#7a2f1a'][i % 3]!, x, y, 17, 1.3);
        dot(g, c, x, y, 8, 1.3);
      });
    return {
      front: (g) => {
        swirl(g);
        for (let i = 0; i < 5; i++) button(g, X(0.006), Y(0.42 - i * 0.09));
        line(g, 'rgba(0,0,0,0.4)', 3, X(-0.012), Y(0.5), X(-0.012), SQ);
      },
      back: swirl,
      sleeve: swirl,
      leg: (g) => {
        seam(g, LX(0.03), 0, LX(0.03), SQ);
        fill(g, 'rgba(232,134,42,0.8)', LX(0), 330, LX(0.3), SQ, LX(0), SQ);
      },
    };
  },
  stripes: () => {
    const s = (g: G) => bands(g, ['', '#2f6f58'], 27, 10);
    return {
      front: (g) => {
        s(g);
        word(g, '?', X(-0.09), Y(0.42), 30, '#c92a24');
      },
      back: s,
      // As wide on the arm as on the chest, though the sheet is stretched differently there.
      sleeve: (g) => bands(g, ['', '#2f6f58'], 39, 56),
      leg: (g) => {
        seam(g, LX(0.04), 0, LX(0.04), SQ);
        fill(g, '#8a3a2a', LX(0.45), 205, LX(0.75), 200, LX(0.77), 262, LX(0.46), 268);
        seam(g, LX(0.45), 205, LX(0.75), 200, LX(0.77), 262, LX(0.46), 268, LX(0.45), 205);
      },
    };
  },
  armor: () => {
    const plates = (g: G, step: number) => {
      for (let y = 40; y < SQ; y += step) {
        line(g, 'rgba(0,0,0,0.75)', 5, 0, y, SQ, y);
        line(g, 'rgba(255,255,255,0.5)', 2.5, 0, y + 5, SQ, y + 5);
        for (let x = 24; x < SQ; x += 60) dot(g, 'rgba(255,240,200,0.75)', x, y + 16, 4);
      }
    };
    return {
      front: (g) => {
        plates(g, 118);
        line(g, 'rgba(0,0,0,0.5)', 5, X(0), 40, X(0), SQ);
        fill(g, '#b3231c', X(-0.055), Y(0.44), X(0.055), Y(0.44), X(0.055), Y(0.36), X(0), Y(0.29), X(-0.055), Y(0.36));
        fill(g, '#e9c14e', X(-0.05), Y(0.375), X(0.05), Y(0.375), X(0.05), Y(0.395), X(-0.05), Y(0.395));
      },
      back: (g) => plates(g, 118),
      sleeve: (g) => plates(g, 62),
      leg: (g) => plates(g, 74),
    };
  },
  tunic: () => {
    const fur = (g: G) => {
      g.fillStyle = '#3f2a18';
      g.fillRect(0, 0, SQ, Y(0.5));
      for (let i = 0; i < 420; i++) {
        const [x, y] = [speck(i, 1) * SQ, speck(i, 2) * Y(0.47)];
        line(g, i % 3 ? '#6b4a2c' : '#a3805a', 3, x, y, x + (speck(i, 3) - 0.5) * 12, y + 17);
      }
    };
    return {
      front: (g) => {
        fur(g);
        for (let i = 0; i < 5; i++) {
          line(g, '#d8c39a', 4, X(-0.03), Y(0.42 - i * 0.04), X(0.03), Y(0.39 - i * 0.04));
          line(g, '#d8c39a', 4, X(0.03), Y(0.42 - i * 0.04), X(-0.03), Y(0.39 - i * 0.04));
        }
        bands(g, ['', '#c08a3a', ''], 14, Y(0.0));
      },
      back: fur,
      leg: (g) => {
        for (let y = 300; y < SQ; y += 30) line(g, '#c8b083', 7, 0, y, SQ, y + 34);
      },
    };
  },
  office: () => ({
    front: (g) => {
      for (let x = 0; x < SQ; x += 22) line(g, 'rgba(70,110,180,0.32)', 3, x, 0, x, SQ);
      line(g, 'rgba(0,0,0,0.25)', 3, X(-0.014), 0, X(-0.014), SQ);
      for (let i = 0; i < 6; i++) button(g, X(0), Y(0.5 - i * 0.085), '#ffffff', 4.5);
      pocket(g, 0.06, 0.4);
      for (const [i, c] of ['#c92a24', '#1a3a8a', '#1a181d'].entries()) line(g, c, 5, X(0.075 + i * 0.015), Y(0.43), X(0.075 + i * 0.015), Y(0.39));
    },
    back: (g) => {
      for (let x = 0; x < SQ; x += 22) line(g, 'rgba(70,110,180,0.32)', 3, x, 0, x, SQ);
      seam(g, 0, Y(0.47), SQ, Y(0.47));
    },
    sleeve: (g) => {
      for (let x = 0; x < SQ; x += 26) line(g, 'rgba(70,110,180,0.32)', 3, x, 0, x, SQ);
    },
    leg: (g) => line(g, 'rgba(255,255,255,0.14)', 5, LX(0.5), 60, LX(0.5), SQ),
  }),
  feathers: (o) => {
    const f = (g: G) => scales(g, 17, (i) => hexCss(o.shirt, 0.68 + speck(i, 6) * 0.5), 'rgba(30,30,45,0.4)');
    return {
      front: (g) => {
        f(g);
        dot(g, 'rgba(232,230,235,0.5)', X(0), Y(0.2), 90, 1.2);
      },
      back: f,
      sleeve: (g) => {
        f(g);
        for (const y of [300, 400]) line(g, 'rgba(30,30,42,0.75)', 34, 0, y, SQ, y);
      },
      leg: (g) => {
        for (let y = 10; y < SQ; y += 24) line(g, 'rgba(120,50,0,0.35)', 4, 0, y, SQ, y);
      },
    };
  },
  cardigan: () => ({
    front: (g) => {
      fill(g, '#f2ecdc', X(-0.07), 0, X(0.07), 0, X(0), Y(0.36));
      for (const s of [-1, 1]) line(g, '#c46a90', 15, X(s * 0.08), 0, X(0.0), Y(0.35));
      line(g, '#c46a90', 22, X(0), Y(0.35), X(0), SQ);
      for (let i = 0; i < 5; i++) button(g, X(0), Y(0.31 - i * 0.075), '#f6efdf', 7);
      scatter(16, (x, y, i) => {
        if (Math.abs(x - SQ / 2) < 40 || y < 160) return;
        for (let p = 0; p < 5; p++) dot(g, i % 2 ? '#fff3f7' : '#b0305a', x + Math.cos(p * 1.257) * 9, y + Math.sin(p * 1.257) * 7, 4, 1.2);
        dot(g, '#f0c04a', x, y, 3.4);
      });
    },
    leg: (g) => {
      for (let x = -SQ; x < SQ; x += 52) {
        line(g, 'rgba(230,190,230,0.3)', 9, x, 0, x + SQ, SQ);
        line(g, 'rgba(230,190,230,0.3)', 9, x + SQ, 0, x, SQ);
      }
    },
  }),
  trench: () => ({
    front: (g) => {
      lapels(g, '#8d7446', '#ded6c4', 0.24, 0.085);
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) button(g, X(s * 0.055), Y(0.2 - i * 0.09), '#3a2412', 8);
    },
    back: (g) => {
      seam(g, 0, Y(0.42), SQ, Y(0.42));
      line(g, 'rgba(0,0,0,0.4)', 3, X(0), Y(0.42), X(0), SQ);
    },
    sleeve: (g) => {
      line(g, '#6a5228', 16, 0, 440, SQ, 440);
      button(g, 60, 440, '#3a2412', 7);
    },
    leg: (g) => {
      line(g, 'rgba(0,0,0,0.55)', 4, LX(0.5), 40, LX(0.5), SQ);
      for (const y of [90, 160]) for (const s of [-1, 1]) button(g, LX(0.5) + s * 42, y, '#3a2412', 8);
    },
  }),
  disco: () => ({
    front: (g) => {
      for (const s of [-1, 1]) {
        line(g, '#cda94a', 5, X(s * 0.115), Y(0.6), X(s * 0.01), Y(0.33), X(s * 0.02), SQ);
        pocket(g, s * 0.1 - 0.035, 0.12);
      }
    },
    back: (g) => {
      for (const r of [70, 52, 34, 16]) {
        g.strokeStyle = r % 4 ? '#d8b04a' : '#c04a7a';
        g.lineWidth = 7;
        g.beginPath();
        g.ellipse(X(0), Y(0.32), r * WIDE, r, 0, 0, 7);
        g.stroke();
      }
    },
    leg: (g) => {
      line(g, '#cda94a', 7, LX(0.03), 30, LX(0.03), SQ);
      fill(g, 'rgba(205,169,74,0.75)', LX(0), 350, LX(0.33), SQ, LX(0), SQ);
    },
  }),
  wetsuit: () => ({
    front: (g) => {
      for (const s of [-1, 1]) fill(g, '#d9ae18', X(s * 0.27), Y(0.52), X(s * 0.13), Y(0.4), X(s * 0.11), Y(0.12), X(s * 0.27), Y(-0.05));
      line(g, 'rgba(255,255,255,0.35)', 3, X(0), 0, X(0), Y(0.12));
      word(g, 'GLUG', X(0), Y(0.3), 34, '#e9e2cf', DISPLAY_FONT);
    },
    back: (g) => {
      line(g, '#c9c9d4', 7, X(0), 0, X(0), Y(0.02));
    },
    sleeve: (g) => bands(g, ['', '', '', '#d9ae18', ''], 60),
    leg: (g) => {
      fill(g, '#d9ae18', LX(0), 0, LX(0.16), 0, LX(0.1), SQ, LX(0), SQ);
      dot(g, 'rgba(0,0,0,0.5)', LX(0.6), 238, 38, 1.4);
    },
  }),
  velvet: () => ({
    all: (g) =>
      scatter(14, (x, y) => {
        line(g, 'rgba(150,40,80,0.5)', 5, x - 22, y + 14, x, y - 18, x + 22, y + 14, x, y + 4, x - 22, y + 14);
        dot(g, 'rgba(150,40,80,0.5)', x, y - 26, 5);
      }),
    front: (g) => {
      lapels(g, '#54102a', '#e4dccb', 0.2, 0.09);
      for (const u of [0.13, 0.05]) button(g, X(0.03), Y(u), '#c9a14e', 7);
    },
    sleeve: (g) => line(g, '#54102a', 34, 0, 480, SQ, 480),
  }),
  chefcoat: () => ({
    front: (g) => {
      line(g, 'rgba(0,0,0,0.3)', 3, X(0.075), 0, X(0.055), SQ);
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) button(g, X(s * 0.05), Y(0.47 - i * 0.075), '#22304a', 6);
      for (const [x, y, r] of [
        [0.1, 0.28, 11],
        [0.12, 0.25, 6],
        [-0.11, 0.14, 8],
      ] as const)
        dot(g, 'rgba(190,40,20,0.65)', X(x), Y(y), r);
    },
    sleeve: (g) => line(g, 'rgba(0,0,0,0.2)', 4, 0, 440, SQ, 440),
    leg: (g) => {
      for (let y = 0; y < SQ; y += 26)
        for (let x = 0; x < SQ; x += 52) {
          g.fillStyle = 'rgba(240,240,248,0.55)';
          g.fillRect(x + (y % 52 ? 26 : 0), y, 26, 26);
        }
    },
  }),
  holes: () => {
    const h = (g: G) =>
      scatter(13, (x, y, i) => {
        const r = 6 + speck(i, 7) * 14;
        dot(g, 'rgba(230,220,235,0.16)', x, y, r + 3);
        dot(g, '#0c090f', x, y, r);
      });
    return { front: h, back: h, sleeve: h, leg: (g) => seam(g, LX(0.04), 0, LX(0.04), SQ) };
  },
  tuxedo: () => ({
    front: (g) => {
      lapels(g, '#2c2933', '#ece6d8', 0.17, 0.07);
      for (const s of [-1, 1]) for (let i = 1; i < 4; i++) line(g, 'rgba(0,0,0,0.14)', 3, X(s * i * 0.013), 0, X(s * i * 0.007), Y(0.2));
      for (let i = 0; i < 3; i++) dot(g, '#17151a', X(0), Y(0.46 - i * 0.075), 5);
      fill(g, '#c92a24', X(0.105), Y(0.4), X(0.115), Y(0.44), X(0.13), Y(0.41), X(0.145), Y(0.435), X(0.15), Y(0.4));
    },
    leg: (g) => line(g, '#3a3642', 15, LX(0.02), 0, LX(0.02), SQ),
  }),
  crew: () => ({
    front: (g) => word(g, 'NOBODY', X(0), Y(0.36), 50, '#e9e2cf'),
    back: (g) => word(g, 'CREW', X(0), Y(0.33), 88, '#e9e2cf'),
    leg: (g) => {
      seam(g, LX(0.04), 0, LX(0.04), SQ);
      fill(g, 'rgba(0,0,0,0.16)', LX(0.02), 130, LX(0.36), 130, LX(0.36), 220, LX(0.02), 220);
      seam(g, LX(0.02), 130, LX(0.36), 130, LX(0.36), 220, LX(0.02), 220);
      line(g, 'rgba(0,0,0,0.4)', 4, LX(0.02), 148, LX(0.36), 148);
    },
  }),
};
