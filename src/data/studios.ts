import { reactive } from 'vue';

import assets from './figma-assets.json';

export type StudioId = 'marcel' | 'gini' | 'azura';
export interface Service {
  id: string;
  name: string;
  minutes: number;
  price?: number;
  image?: string;
}
export interface Studio {
  id: StudioId;
  name: string;
  owner: string;
  subtitle: string;
  description: string;
  quote: string;
  logo: string;
  cover: string[];
  background?: string;
  gallery: string[];
  preview: string[];
  services: Service[];
  close: number;
  whatsapp?: string;
  hours?: Record<string, { open: number; close: number }[]>;
  exceptions?: Record<string, { open: number; close: number }[]>;
}
export const figma = assets as Record<string, Record<string, string>>;
export const asset = (screen: string, name: string): string => figma[screen]?.[name] ?? '';
const gallery = (screen: string, prefix: string) =>
  Object.entries(figma[screen] ?? {})
    .filter(([key]) => key.startsWith(prefix))
    .map(([, path]) => path);
const services = (prefix: string, names: string[], duration = 60): Service[] =>
  names.map((name, i) => ({ id: `${prefix}-${i}`, name, minutes: i === 0 ? 30 : duration }));
export const studios: Studio[] = reactive([
  {
    id: 'marcel',
    name: 'Marcel Peluquería',
    owner: 'Verónica Andrade',
    subtitle: 'Peluquería & estilismo',
    description:
      'Somos parte de Estudio Trilogía, un espacio familiar dedicado a resaltar tu belleza con cortes, color y tratamientos capilares. Brindamos atención personalizada y profesional para que te sientas feliz con tu nuevo look.',
    quote: 'Un buen cambio no se nota solo en el espejo… se nota en tu actitud.',
    logo: asset('33:738', 'imgRectangle15'),
    cover: [asset('33:718', 'imgRectangle16'), asset('33:718', 'imgRectangle17')],
    gallery: gallery('42:369', 'imgM'),
    preview: ['imgM131', 'imgM161', 'imgM141'].map((n) => asset('33:738', n)),
    close: 18 * 60,
    services: services(
      'mp',
      [
        'Cortes',
        'Ondulaciones',
        'Tintes / Tintes de raíz',
        'High light / Mechas',
        'Balayage / Balayage profesional',
        'Iluminación',
        'Colores fantasía',
        'Repolarización',
        'Hidratación profunda',
        'Tratamientos capilares nutritivos',
        'Planchados',
        'Alisado permanente',
        'Bótox capilar',
        'Peinados para toda ocasión',
      ],
      90,
    ),
  },
  {
    id: 'gini',
    name: 'Gini Studio',
    owner: 'Angie Buendía',
    subtitle: 'Uñas, maquillaje & cejas',
    description:
      'Aquí vienes a sentirte arreglada sin perder tu estilo. Trabajamos con detalle, pulso y paciencia: uñas bonitas, cejas limpias y maquillaje para resaltar tu belleza.',
    quote: 'Tu estilo está en los pequeños detalles.',
    logo: asset('41:223', 'imgRectangle56'),
    background: asset('41:223', 'imgRectangle54'),
    cover: [asset('33:718', 'imgRectangle12'), asset('33:718', 'imgRectangle13')],
    gallery: gallery('42:385', 'imgG'),
    preview: ['imgG124', 'imgG16', 'imgG74'].map((n) => asset('42:385', n)),
    close: 18 * 60,
    services: services('gs', [
      'Esmaltado express',
      'Manicure',
      'Pedicure',
      'Esmaltado permanente',
      'Rubber gel',
      'Baño de acrílico',
      'Baño en polygel',
      'Uñas en gel',
      'Uñas acrílicas',
      'Uñas softgel',
      'Uñas en polygel',
      'Esculpidas',
      'Depilación de cejas (navaja / hilo / cera)',
      'Diseño de cejas',
      'Maquillaje social',
      'Maquillaje de novia',
      'Maquillaje artístico',
    ]),
  },
  {
    id: 'azura',
    name: 'Azura Estética',
    owner: 'Andrea Buendía',
    subtitle: 'Cuidado de la piel & bienestar',
    description:
      'Un espacio para verte bien y sentirte aún mejor. Aquí combinamos cuidado de piel, aparatología y masajes para que salgas relajada, con la piel linda y con esa sensación de “me hacía falta esto”.',
    quote: 'Tu piel no necesita perfección… necesita cuidado constante.',
    logo: asset('35:187', 'imgRectangle68'),
    background: asset('35:187', 'imgRectangle67'),
    cover: [asset('33:718', 'imgRectangle14'), asset('33:718', 'imgRectangle15')],
    gallery: gallery('42:411', 'imgA'),
    preview: ['imgA31', 'imgA62', 'imgA51'].map((n) => asset('35:187', n)),
    close: 19 * 60,
    services: services('ae', [
      'Limpiezas faciales completas',
      'Hidrataciones profundas con microagujas',
      'Dermaplaning',
      'Depilación con cera',
      'Depilación permanente con Láser SHR',
      'Masajes relajantes con piedras calientes',
      'Chocoterapia',
      'Masajes descontracturantes y terapéuticos con aparatología',
      'Lifting de pestañas',
      'Pestañas pelo a pelo',
      'Lipo sin cirugía + hidrolipoclasia',
      'Tratamientos para pigmentación',
      'Tratamientos para acné',
      'Tratamientos para envejecimiento',
    ]),
  },
]);

export const studioById = (id: string): Studio | undefined => studios.find((studio) => studio.id === id);
