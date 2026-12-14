import { TargetItem } from '../types/ar';

export const CAMERA_FEED_SCENE_URL = '/san-lorenzo/iglesia.jpg';

export const DEFAULT_TARGETS: TargetItem[] = [
  {
    id: 'sl-iglesia',
    title: 'Iglesia de San Lorenzo',
    subtitle: 'Patrimonio Colonial · Siglo XVIII',
    fileName: 'iglesia_san_lorenzo.jpg',
    width: 2048,
    height: 1536,
    imageUrl: '/san-lorenzo/iglesia.jpg',
    aspectVariant: 'landscape',
    lat: -21.418691,
    lng: -64.749587,
    era: 'Siglo XVIII · Colonial',
    locationTag: 'Frente a la Plaza Principal',
    story:
      'Construida a inicios del siglo XVIII, la Iglesia de San Lorenzo es el corazón espiritual y arquitectónico del municipio. Su torre blanca y techos de teja colonial han visto pasar más de tres siglos de historia chapaca y celebraciones patronales cada 10 de agosto.',
    funFact:
      'Cada mes de agosto la fiesta de San Lorenzo reúne a promesantes, música de erke y caja, y visitantes de todo Tarija frente a su atrio.',
    hotspots: [
      {
        id: 'hs-sl-1',
        label: 'Torre del campanario',
        description:
          'Su campanario colonial de adobe encalado es el emblema más reconocible de la villa de San Lorenzo.',
        kind: 'info',
        yaw: 175,
        yPct: 38,
      },
      {
        id: 'hs-sl-2',
        label: 'Ir a la Plaza Principal',
        description: 'Cruza frente al atrio para recorrer la Plaza Eustaquio Méndez.',
        kind: 'portal',
        yaw: 225,
        yPct: 58,
        linkTargetId: 'sl-plaza',
      },
    ],
  },
  {
    id: 'sl-moto-mendez',
    title: 'Casa Museo Moto Méndez',
    subtitle: 'Hogar del héroe de la independencia chapaca',
    fileName: 'casa_moto_mendez.jpg',
    width: 1080,
    height: 777,
    imageUrl: '/san-lorenzo/moto-mendez.jpg',
    aspectVariant: 'landscape',
    lat: -21.417377,
    lng: -64.749699,
    era: 'Siglo XIX · Independencia',
    locationTag: 'Centro Histórico de San Lorenzo',
    story:
      'Esta casona colonial de adobe y balcones de madera fue el hogar del coronel Eustaquio «Moto» Méndez, líder montonero y héroe de la Batalla de La Tablada. Hoy conserva reliquias, armas históricas y recuerdos de la lucha por la independencia de Tarija.',
    funFact:
      'La casa fue declarada Monumento Nacional de Bolivia y guarda objetos personales auténticos del caudillo chapaco.',
    hotspots: [
      {
        id: 'hs-sl-3',
        label: 'Balcones coloniales',
        description:
          'Tallados en madera tradicional del valle, conservan la arquitectura original del siglo XIX.',
        kind: 'info',
        yaw: 170,
        yPct: 45,
      },
      {
        id: 'hs-sl-4',
        label: 'Volver a la Iglesia',
        description: 'Regresa al punto central frente a la Iglesia de San Lorenzo.',
        kind: 'portal',
        yaw: 220,
        yPct: 56,
        linkTargetId: 'sl-iglesia',
      },
    ],
  },
  {
    id: 'sl-plaza',
    title: 'Plaza Principal Eustaquio Méndez',
    subtitle: 'Punto de encuentro e identidad chapaca',
    fileName: 'plaza_eustaquio_mendez.jpg',
    width: 1920,
    height: 1080,
    imageUrl: '/san-lorenzo/plaza.jpg',
    aspectVariant: 'landscape',
    lat: -21.417877,
    lng: -64.749389,
    era: 'Centro Histórico',
    locationTag: 'Casco Viejo · San Lorenzo',
    story:
      'Rodeada de casonas de teja y árboles centenarios, la plaza principal rinde homenaje a Eustaquio «Moto» Méndez con su monumento central. Es el escenario vivo de ferias artesanales, encuentros culturales, gastronomía típica y tardes en familia.',
    funFact:
      'Muy cerca de la plaza se preparan los tradicionales rosquetes, empanadas blanqueadas y la chicha de uva típicos de San Lorenzo.',
    hotspots: [
      {
        id: 'hs-sl-5',
        label: 'Monumento al Moto Méndez',
        description:
          'Homenaje central al caudillo nacido en la provincia Méndez, símbolo de valentía tarijeña.',
        kind: 'info',
        yaw: 180,
        yPct: 50,
      },
      {
        id: 'hs-sl-6',
        label: 'Visitar Casa Museo',
        description: 'Camina unas cuadras hasta la Casa Museo del Moto Méndez.',
        kind: 'portal',
        yaw: 135,
        yPct: 58,
        linkTargetId: 'sl-moto-mendez',
      },
    ],
  },
  {
    id: 'sl-guadalquivir',
    title: 'Río Guadalquivir y Paisaje Chapaco',
    subtitle: 'Naturaleza, sauces y tradición del valle',
    fileName: 'rio_guadalquivir.jpg',
    width: 1920,
    height: 1080,
    imageUrl: '/san-lorenzo/guadalquivir.jpg',
    aspectVariant: 'landscape',
    lat: -21.336437,
    lng: -64.766099,
    era: 'Patrimonio Natural',
    locationTag: 'Ribera de San Lorenzo',
    story:
      'El río Guadalquivir serpentea por el valle de San Lorenzo entre sauces llorones, puentes tradicionales y serranías verdes. Sus riberas han inspirado coplas, tonadas de carnaval y paseos familiares que forman parte esencial de la cultura chapaca.',
    funFact:
      'San Lorenzo es conocido como la «Tierra del Moto Méndez» y puerta de entrada a rutas naturales hacia Coimbra, Tarija Cancha y Tomatas.',
    hotspots: [
      {
        id: 'hs-sl-7',
        label: 'Ribera y sauces',
        description:
          'Espacio ideal para el turismo de naturaleza, fotografía y descanso a pocos minutos del centro.',
        kind: 'info',
        yaw: 185,
        yPct: 52,
      },
      {
        id: 'hs-sl-8',
        label: 'Volver a la Plaza Principal',
        description: 'Regresa al centro histórico de San Lorenzo.',
        kind: 'portal',
        yaw: 140,
        yPct: 55,
        linkTargetId: 'sl-plaza',
      },
    ],
  },
];
