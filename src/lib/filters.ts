export const CAR_BRANDS = [
  'Ferrari',
  'Porsche',
  'BMW',
  'Mercedes-Benz',
  'Lamborghini',
  'Audi',
  'McLaren',
  'Nissan',
  'Toyota',
  'Honda',
  'Mazda',
  'Subaru',
  'Ford',
  'Chevrolet',
  'Aston Martin',
  'Alfa Romeo',
  'Volkswagen',
  'Lotus',
  'Bugatti',
  'Koenigsegg',
  'Pagani',
  'Renault',
  'Peugeot',
  'Mitsubishi',
  'Lexus',
  'Dodge',
  'Red Bull',
] as const;

export const DISCIPLINE_OPTIONS = [
  { value: 'all', label: 'Todas las disciplinas' },
  { value: 'gt', label: 'GT3 / GT4 / GTE' },
  { value: 'formula', label: 'Fórmula / F1 / Monoplazas' },
  { value: 'street', label: 'Deportivos / Calle' },
  { value: 'classic', label: 'Clásicos / Históricos' },
  { value: 'lmp', label: 'Prototipos / LMP / Hypercar' },
  { value: 'rally', label: 'Rally / Touge / Montaña' },
  { value: 'drift', label: 'Drift' },
  { value: 'circuit', label: 'Circuitos FIA / Internacionales' },
] as const;

export const DRIVETRAIN_OPTIONS = [
  { value: 'all', label: 'Cualquier tracción' },
  { value: 'RWD', label: 'RWD (Trasera)' },
  { value: 'AWD', label: 'AWD / 4WD (Total)' },
  { value: 'FWD', label: 'FWD (Delantera)' },
] as const;

export const SORT_OPTIONS = [
  { value: 'relevance', label: 'Relevancia y Realismo' },
  { value: 'hp-desc', label: 'Mayor potencia (CV)' },
  { value: 'hp-asc', label: 'Menor potencia (CV)' },
  { value: 'likes', label: 'Más valorados' },
  { value: 'newest', label: 'Más recientes' },
  { value: 'az', label: 'Alfabético (A-Z)' },
] as const;

// Map UI brand names to Assetto-DB URL slugs when they differ
export function toAssettoDbBrandSlug(brand: string): string {
  if (brand === 'Mercedes-Benz') return 'Mercedes';
  return brand;
}

// Match brand aliases cleanly (e.g. Mercedes-Benz matches Mercedes, AMG, Merc)
export function matchesBrand(text: string, brand: string): boolean {
  if (!brand || brand === 'all') return true;
  const lower = text.toLowerCase();
  const b = brand.toLowerCase();
  if (b === 'mercedes-benz') {
    return /\b(mercedes|amg|benz)\b/i.test(lower);
  }
  if (b === 'chevrolet') {
    return /\b(chevrolet|chevy|corvette|camaro)\b/i.test(lower);
  }
  if (b === 'volkswagen') {
    return /\b(volkswagen|vw|golf|scirocco|polo)\b/i.test(lower);
  }
  if (b === 'alfa romeo') {
    return /\b(alfa\s*romeo|alfa)\b/i.test(lower);
  }
  return lower.includes(b);
}

export function matchesDiscipline(text: string, discipline: string): boolean {
  if (!discipline || discipline === 'all') return true;
  switch (discipline) {
    case 'gt':
      return /\b(gt3|gt4|gte|gt2|gt1|dtm|cup|challenge|trofeo|lmgt3)\b/i.test(text);
    case 'formula':
      return /\b(f1|f2|f3|f4|formula|monoplaza|indy|gp2|w\d{2}|rb\d{2}|sf-?\d{2}|mp4)\b/i.test(text);
    case 'street':
      return /\b(road|street|sport|coupe|sedan|rs|m3|m4|m5|911|gt-?r|supra|nsx|civic|golf|focus|berlinetta|spyder|turbo)\b/i.test(
        text
      );
    case 'classic':
      return /\b(classic|historic|vintage|19[5-9]\d|group [abc]|grupo [abc]|touring|250|f40|countach|e30|ae86|skyline r32)\b/i.test(
        text
      );
    case 'lmp':
      return /\b(lmp|lmdh|lmh|hypercar|prototype|919|963|valkyrie|le mans|endurance|group c)\b/i.test(
        text
      );
    case 'rally':
      return /\b(rally|wrc|touge|hillclimb|mountain|pass|subaru|evo|lancer|quattro|stratos|gravel|tarmac)\b/i.test(
        text
      );
    case 'drift':
      return /\b(drift|silvia|s13|s14|s15|chaser|jzx|180sx|240sx|rx-?7|350z|ebisu)\b/i.test(text);
    case 'circuit':
      return /\b(circuit|raceway|ring|gp|international|speedway|autodromo|monza|spa|silverstone|suzuka|sebring|yas marina|imola|le mans|n[uü]rburgring)\b/i.test(
        text
      );
    default:
      return true;
  }
}
