export type AiditNotificationType =
  | 'bando'
  | 'system';

export type AiditNotificationDestination = {
  type: 'bando';
  bandoId: number;
};

export type AiditNotificationAction = {
  label: string;
  destination: AiditNotificationDestination;
};

export type AiditNotification = {
  id: string;

  type: AiditNotificationType;

  title: string;

  message: string;

  createdAt: string;

  read: boolean;

  action?: AiditNotificationAction;
};

const demoInitialNotifications: AiditNotification[] = [
  {
    id: 'notification-1',

    type: 'bando',

    title: 'Nuovo bando trovato',

    message:
      'Competenze AI e automazione per PMI è compatibile con il profilo della tua azienda.',

    createdAt: '2026-07-27T14:42:00+02:00',

    read: false,

    action: {
      label: 'Apri bando',

      destination: {
        type: 'bando',
        bandoId: 4,
      },
    },
  },

  {
    id: 'notification-2',

    type: 'bando',

    title: 'Nuova opportunità nella tua area',

    message:
      'È disponibile il bando Efficienza energetica per imprese lombarde.',

    createdAt: '2026-07-27T09:15:00+02:00',

    read: false,

    action: {
      label: 'Apri bando',

      destination: {
        type: 'bando',
        bandoId: 1,
      },
    },
  },

  {
    id: 'notification-3',

    type: 'bando',

    title: 'Scadenza aggiornata',

    message:
      'La scadenza del bando Digitalizzazione dei processi produttivi è stata aggiornata.',

    createdAt: '2026-07-26T16:03:00+02:00',

    read: false,

    action: {
      label: 'Apri bando',

      destination: {
        type: 'bando',
        bandoId: 2,
      },
    },
  },

  {
    id: 'notification-4',

    type: 'system',

    title: 'Profilo aziendale aggiornato',

    message:
      'Le informazioni della tua azienda sono state aggiornate correttamente.',

    createdAt: '2026-07-24T11:28:00+02:00',

    read: true,
  },
];

export const initialNotifications: AiditNotification[] =
  __DEV__ && process.env.EXPO_PUBLIC_AIDIT_DEMO_MODE !== 'false'
    ? demoInitialNotifications
    : [];
