/**
 * Extracts explicit horsepower (CV/HP/BHP/PS/kW) from text, or estimates
 * accurate real-world factory horsepower for well-known Assetto Corsa cars.
 */

const REAL_WORLD_HP_RULES: Array<[RegExp, number]> = [
  // Hypercars & Prototypes
  [/koenigsegg\s+one:1/i, 1360],
  [/koenigsegg\s+jesko/i, 1600],
  [/koenigsegg\s+agera/i, 1160],
  [/bugatti\s+chiron/i, 1500],
  [/bugatti\s+veyron/i, 1001],
  [/valkyrie/i, 1160],
  [/porsche\s+919/i, 1160],
  [/porsche\s+963/i, 680],
  [/pagani\s+huayra/i, 730],
  [/pagani\s+zonda/i, 750],
  [/laferrari/i, 963],
  [/ferrari\s+fxx/i, 1050],
  [/mclaren\s+p1/i, 916],
  [/mclaren\s+senna/i, 800],
  [/porsche\s+918/i, 887],
  [/hennessey/i, 1244],

  // Formula / Open Wheel
  [/\b(rb20|rb19|rb18|w09|w11|w14|sf-?24|sf-?23|f1[\s-]202\d|formula\s+hybrid)\b/i, 1000],
  [/\b(f1[\s-]200\d|f2004|f2002|f1-2000|mp4[\s/-]20|r25|r26)\b/i, 850],
  [/\b(formula\s+rss\s*3|f3|formula\s*3)\b/i, 380],
  [/\b(formula\s+rss\s*4|f4|formula\s*4)\b/i, 180],
  [/\b(formula\s*2|f2|gp2)\b/i, 620],
  [/\b(kart|go-?kart)\b/i, 35],

  // Ferrari
  [/ferrari\s+f12/i, 740],
  [/ferrari\s+812/i, 800],
  [/ferrari\s+488\s*gt3/i, 550],
  [/ferrari\s+488/i, 670],
  [/ferrari\s+296\s*gt3/i, 600],
  [/ferrari\s+296/i, 830],
  [/ferrari\s+458\s*gt[23]/i, 500],
  [/ferrari\s+458/i, 570],
  [/ferrari\s+f40/i, 478],
  [/ferrari\s+f50/i, 520],
  [/ferrari\s+enzo/i, 660],
  [/ferrari\s+360/i, 400],
  [/ferrari\s+f430/i, 490],
  [/ferrari\s+california/i, 460],
  [/ferrari\s+250/i, 280],
  [/ferrari\s+testarossa/i, 390],

  // Porsche
  [/911\s*gt3\s*r\s*rennsport/i, 620],
  [/911\s*gt3\s*r\b/i, 565],
  [/911\s*gt3\s*rs/i, 525],
  [/911\s*gt3/i, 510],
  [/911\s*gt2\s*rs/i, 700],
  [/911.*(992).*turbo/i, 650],
  [/911.*(991).*turbo/i, 580],
  [/911.*(997).*turbo/i, 500],
  [/911.*(993).*turbo/i, 408],
  [/911.*(964).*turbo/i, 360],
  [/911\s*carrera/i, 385],
  [/porsche\s+718|cayman\s*gt4/i, 420],
  [/carrera\s+gt/i, 612],

  // BMW
  [/bmw\s+m4\s*gt3/i, 590],
  [/bmw\s+m4/i, 510],
  [/bmw\s+m5\s*e60/i, 507],
  [/bmw\s+m5\s*f90/i, 625],
  [/bmw\s+m5\s*e39/i, 400],
  [/bmw\s+m5\s*e34/i, 315],
  [/bmw\s+m3\s*g80/i, 510],
  [/bmw\s+m3\s*f80/i, 431],
  [/bmw\s+m3\s*e92/i, 420],
  [/bmw\s+m3\s*e46/i, 343],
  [/bmw\s+m3\s*e36/i, 321],
  [/bmw\s+m3\s*e30/i, 200],
  [/bmw\s+m2/i, 460],
  [/bmw\s+m6\s*gt3/i, 585],
  [/bmw\s+m8\s*gte/i, 500],
  [/bmw\s+z4\s*gt3/i, 515],

  // Mercedes-Benz
  [/amg\s*gt3/i, 550],
  [/amg\s*gt\s*black/i, 730],
  [/amg\s*gt\s*r/i, 585],
  [/amg\s*gt/i, 510],
  [/c63\s*amg/i, 510],
  [/190e.*evo/i, 235],
  [/clk\s*gtr/i, 612],
  [/sls\s*amg/i, 571],

  // Lamborghini
  [/revuelto/i, 1015],
  [/aventador\s*svj/i, 770],
  [/aventador/i, 740],
  [/hurac[aá]n\s*gt3/i, 585],
  [/hurac[aá]n/i, 640],
  [/gallardo/i, 560],
  [/murci[eé]lago/i, 640],
  [/diablo/i, 550],
  [/countach/i, 455],

  // Audi
  [/r8\s*lms\s*gt3/i, 585],
  [/audi\s+r8/i, 620],
  [/audi\s+rs6/i, 630],
  [/audi\s+rs3/i, 400],
  [/audi\s+rs4|rs5/i, 450],
  [/audi\s+quattro\s*s1/i, 540],
  [/audi\s+tt/i, 400],

  // McLaren
  [/mclaren\s+720s\s*gt3/i, 550],
  [/mclaren\s+720s/i, 720],
  [/mclaren\s+765/i, 765],
  [/mclaren\s+650s/i, 650],
  [/mclaren\s+570s/i, 570],
  [/mclaren\s+f1\b/i, 627],

  // Aston Martin
  [/vantage\s*gt3/i, 535],
  [/vantage/i, 510],
  [/dbs/i, 725],
  [/db11/i, 608],

  // JDM (Nissan, Toyota, Honda, Mazda, Subaru, Mitsubishi)
  [/gt-?r\s*r35|r35\s*gt-?r/i, 570],
  [/skyline.*r34|r34\s*gt-?r/i, 280],
  [/skyline.*r33|r33\s*gt-?r/i, 280],
  [/skyline.*r32|r32\s*gt-?r/i, 280],
  [/silvia\s*s15/i, 250],
  [/silvia\s*s14/i, 220],
  [/silvia\s*s13|180sx|240sx/i, 205],
  [/370z/i, 332],
  [/350z/i, 300],
  [/supra\s*mk5|gr\s*supra/i, 382],
  [/supra/i, 330],
  [/gr\s*yaris/i, 261],
  [/ae86|trueno|levin/i, 130],
  [/gt86|brz|gr86/i, 228],
  [/civic\s*type\s*r\s*fl5|fk8/i, 320],
  [/civic\s*type\s*r\s*ek9/i, 185],
  [/civic\s*sir|eg6/i, 170],
  [/s2000/i, 240],
  [/nsx\s*gt3/i, 550],
  [/nsx/i, 290],
  [/integra\s*type\s*r/i, 200],
  [/rx-?7\s*fd/i, 280],
  [/rx-?7\s*fc/i, 205],
  [/mx-?5|miata/i, 184],
  [/impreza\s*wrx\s*sti|wrx\s*sti/i, 305],
  [/lancer\s*evo/i, 295],

  // Ford, Chevrolet, Dodge, VW, Alfa, Renault, Lotus
  [/ford\s+gt\b/i, 660],
  [/mustang\s*gt3/i, 540],
  [/mustang\s*shelby|gt500/i, 760],
  [/mustang/i, 450],
  [/focus\s*rs/i, 350],
  [/corvette\s*c8\s*z06/i, 670],
  [/corvette\s*c8/i, 495],
  [/corvette\s*c7/i, 650],
  [/camaro\s*zl1/i, 650],
  [/viper/i, 645],
  [/challenger\s*srt\s*demon/i, 840],
  [/challenger\s*hellcat/i, 717],
  [/golf\s*r\b/i, 320],
  [/golf\s*gti/i, 245],
  [/giulia\s*gtam|quadrifoglio/i, 510],
  [/megane\s*rs/i, 300],
  [/clio\s*rs|clio\s*cup/i, 200],
  [/lotus\s*exige/i, 410],
  [/lotus\s*elise/i, 220],
  [/\bgt3\b/i, 550],
  [/\bgt4\b/i, 430],
  [/\blmp2\b/i, 600],
  [/\blmp1\b|\blmh\b|\blmdh\b/i, 680],
];

export function extractHorsepower(text: string): number | undefined {
  if (!text) return undefined;

  // 1. Direct HP/BHP/CV/PS match in text
  const hpMatch = text.match(/\b(\d{2,4})\s*(?:bhp|whp|hp|cv|ps)\b/i);
  if (hpMatch) {
    const val = Number(hpMatch[1]);
    if (val >= 20 && val <= 2500) return val;
  }

  // 2. kW conversion (1 kW ≈ 1.36 CV)
  const kwMatch = text.match(/\b(\d{2,4})\s*kw\b/i);
  if (kwMatch) {
    const val = Math.round(Number(kwMatch[1]) * 1.36);
    if (val >= 20 && val <= 2500) return val;
  }

  // 3. Known real-world car specs lookup
  for (const [pattern, hp] of REAL_WORLD_HP_RULES) {
    if (pattern.test(text)) return hp;
  }

  return undefined;
}
