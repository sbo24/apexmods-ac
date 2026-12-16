import { proxyImageUrl } from './cm-protocol';
import type { ModItem } from './types';

export const FEATURED_MODS: ModItem[] = [
  {
    id: 'featured-rss-f3-v6',
    title: 'Formula RSS 3 V6 (Gratis Oficial — Race Sim Studio)',
    description:
      'Referencia absoluta en físicas de monoplazas para Assetto Corsa. Aerodinámica, neumáticos y telemetría diseñados por ingenieros de simracing con calidad superior a DLC oficial.',
    category: 'cars',
    source: 'featured',
    sourceName: 'Race Sim Studio',
    imageUrl: proxyImageUrl(
      'https://images.unsplash.com/photo-1541443131876-44b03de101c5?auto=format&fit=crop&w=900&q=80'
    ),
    downloadUrl: 'https://racesimstudio.com/shop',
    pageUrl: 'https://racesimstudio.com/shop',
    author: 'Race Sim Studio (RSS)',
    version: 'Gratis Oficial',
    hp: 380,
    tags: ['Físicas Pro', 'Fórmula', 'RSS', 'Gratis'],
    verified: true,
    realismTier: 'pro',
    installMethod: 'page-only',
    hostLabel: 'RSS Oficial',
  },
  {
    id: 'featured-vrc-free',
    title: 'VRC Virtual Racing Cars — Colección Gratuita Oficial',
    description:
      'Prototipos LMP, Fórmula y Turismos creados desde cero por VRC Modding Team con modelos 3D exactos, sonido real grabado en pista y comportamiento de suspensión y neumáticos fiel a la realidad.',
    category: 'cars',
    source: 'featured',
    sourceName: 'VRC Modding',
    imageUrl: proxyImageUrl(
      'https://images.unsplash.com/photo-1511919884226-fd3cad34687c?auto=format&fit=crop&w=900&q=80'
    ),
    downloadUrl: 'https://www.virtual-racing-cars.com/assetto-corsa/',
    pageUrl: 'https://www.virtual-racing-cars.com/assetto-corsa/',
    author: 'VRC Modding Team',
    version: 'Oficial',
    hp: 680,
    tags: ['Físicas Pro', 'LMP / F1', 'VRC', 'Scratch-Made'],
    verified: true,
    realismTier: 'pro',
    installMethod: 'page-only',
    hostLabel: 'VRC Oficial',
  },
  {
    id: 'featured-fat-alfie-tracks',
    title: 'Circuitos Históricos de Fat-Alfie (Feldbergring / Fonteny)',
    description:
      'Considerados los circuitos más realistas y detallados jamás hechos para Assetto Corsa. Malla física de alta densidad, baches reales y ambientación histórica verificada en OverTake.',
    category: 'tracks',
    source: 'featured',
    sourceName: 'OverTake · Pro',
    imageUrl: proxyImageUrl(
      'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=80'
    ),
    downloadUrl: 'https://www.overtake.gg/downloads/feldbergring.21195/',
    pageUrl: 'https://www.overtake.gg/downloads/feldbergring.21195/',
    author: 'Fat-Alfie',
    version: 'v2.x',
    tags: ['Físicas Pro', 'Circuito Real', 'OverTake', 'Scratch-Made'],
    verified: true,
    realismTier: 'pro',
    installMethod: 'page-only',
    hostLabel: 'OverTake',
  },
  {
    id: 'featured-srp-main',
    title: 'Shutoko Revival Project (SRP) — Autopista de Tokio',
    description:
      'Reconstrucción fiel a escala real de más de 180 km de las autopistas C1, Wangan y Yokohama en Tokio, con servidores dedicados y físicas de coches JDM ajustadas por el equipo SRP.',
    category: 'tracks',
    source: 'featured',
    sourceName: 'SRP Oficial',
    imageUrl: proxyImageUrl(
      'https://images.unsplash.com/photo-1542051841857-5f90071e7989?auto=format&fit=crop&w=900&q=80'
    ),
    downloadUrl: 'https://github.com/Shutoko-Revival-Project/SRP-Track/releases',
    pageUrl: 'https://shutokorevivalproject.com/',
    author: 'SRP Team',
    version: '0.9.3',
    tags: ['JDM', 'Escala 1:1', 'Tokio', 'Oficial'],
    verified: true,
    realismTier: 'pro',
    installMethod: 'page-only',
    hostLabel: 'SRP Oficial',
  },
  {
    id: 'featured-csp-info',
    title: 'Custom Shaders Patch (CSP) — Motor Físico y Gráfico',
    description:
      'Imprescindible para físicas extendidas (neumáticos, lluvia real, suspensión avanzada), iluminación realista y soporte completo de mods modernos en Content Manager.',
    category: 'graphics',
    source: 'featured',
    sourceName: 'ACStuff Oficial',
    imageUrl: proxyImageUrl(
      'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=900&q=80'
    ),
    downloadUrl: 'https://acstuff.club/patch/',
    pageUrl: 'https://acstuff.club/patch/',
    author: 'Ilja Jusupov (x4fab)',
    version: 'v0.2.x',
    tags: ['CSP', 'Físicas Extendidas', 'Esencial'],
    verified: true,
    realismTier: 'pro',
    installMethod: 'page-only',
    hostLabel: 'ACStuff Oficial',
  },
  {
    id: 'featured-cmrt-hud',
    title: 'CMRT Essential HUD (Telemetría Estilo ACC)',
    description:
      'HUD profesional en Lua con radar de proximidad, temperaturas de neumáticos y frenos, delta en vivo y tabla de tiempos fiel a Assetto Corsa Competizione.',
    category: 'apps',
    source: 'featured',
    sourceName: 'OverTake · Pro',
    imageUrl: proxyImageUrl(
      'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=900&q=80'
    ),
    downloadUrl: 'https://www.overtake.gg/downloads/cmrt-essential-hud.69475/',
    pageUrl: 'https://www.overtake.gg/downloads/cmrt-essential-hud.69475/',
    author: 'CMRT Group',
    version: 'v2.x',
    tags: ['HUD', 'Radar', 'Telemetría', 'Lua App'],
    verified: true,
    realismTier: 'pro',
    installMethod: 'page-only',
    hostLabel: 'OverTake',
  },
  {
    id: 'featured-ac-real-penalty',
    title: 'Assetto Corsa Real Penalty & Race Control',
    description:
      'App esencial para carreras realistas y ligas: sistema de sanciones FIA, banderas, salida lanzada y control de límites de pista.',
    category: 'apps',
    source: 'featured',
    sourceName: 'GitHub · Verificado',
    imageUrl: proxyImageUrl(
      'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=900&q=80'
    ),
    downloadUrl: 'https://github.com/Davide-C/RealPenalty/archive/refs/heads/master.zip',
    pageUrl: 'https://github.com/Davide-C/RealPenalty',
    author: 'Davide-C',
    version: 'GitHub',
    tags: ['App', 'Ligas', 'Reglamento', 'ZIP Directo'],
    verified: true,
    realismTier: 'pro',
    installMethod: 'cm-direct',
    hostLabel: 'GitHub ZIP',
  },
];
