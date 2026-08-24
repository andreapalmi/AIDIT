import type {
    ReactNode,
} from 'react';

import {
    View,
    type ColorValue,
    type StyleProp,
    type ViewStyle,
} from 'react-native';

import Svg, {
    Circle,
    Ellipse,
    Line,
    Path,
    Polygon,
    Polyline,
    Rect,
    Text as SvgText,
} from 'react-native-svg';


type PlatformName =
  | string
  | {
      ios?:
        string;

      android?:
        string;

      web?:
        string;
    };


export type SymbolViewProps = {
  name:
    PlatformName;

  tintColor?:
    ColorValue;

  size?:
    number;

  style?:
    StyleProp<ViewStyle>;

  fallback?:
    ReactNode;

  weight?:
    unknown;

  type?:
    unknown;

  animationSpec?:
    unknown;

  colors?:
    unknown;

  resizeMode?:
    unknown;

  scale?:
    unknown;
};


const symbolAliases:
  Record<
    string,
    string
  > = {
    'arrow.right':
      'arrow_forward',

    'arrow.left':
      'chevron_left',

    'arrow.up.right':
      'north_east',

    'chevron.left':
      'chevron_left',

    'chevron.right':
      'chevron_right',

    'chevron.down':
      'expand_more',

    'chevron.up':
      'expand_less',

    checkmark:
      'check',

    'checkmark.circle':
      'check',

    'checkmark.circle.fill':
      'check',

    bookmark:
      'bookmark',

    'bookmark.fill':
      'bookmark',

    'person.crop.circle':
      'person',

    'person.crop.circle.fill':
      'person',

    'person.badge.plus':
      'person_add',

    'person.2.fill':
      'group_add',

    'person.2.badge.gearshape.fill':
      'group_add',

    'info.circle':
      'info',

    'info.circle.fill':
      'info',

    bell:
      'notifications',

    'bell.fill':
      'notifications',

    'bell.slash':
      'notifications_off',

    'bell.slash.fill':
      'notifications_off',

    magnifyingglass:
      'search',

    'slider.horizontal.3':
      'tune',

    'line.3.horizontal.decrease':
      'tune',

    clock:
      'schedule',

    'clock.fill':
      'history',

    'archivebox.fill':
      'inventory_2',

    'list.bullet':
      'list',

    calendar:
      'calendar_month',

    eurosign:
      'euro',

    xmark:
      'close',

    'square.and.arrow.up':
      'open_in_new',

    trash:
      'delete',

    'trash.fill':
      'delete',

    'doc.on.doc':
      'content_copy',

    'doc.on.doc.fill':
      'content_copy',

    gearshape:
      'settings',

    'gearshape.fill':
      'settings',

    'lock.fill':
      'lock',

    'key.fill':
      'key',

    questionmark:
      'help',

    'questionmark.circle.fill':
      'help',

    'exclamationmark.triangle':
      'warning',

    'exclamationmark.triangle.fill':
      'warning',

    'rectangle.portrait.and.arrow.right':
      'logout',

    'building.2.fill':
      'factory',

    'bolt.fill':
      'bolt',

    'globe.europe.africa.fill':
      'public',

    'graduationcap.fill':
      'school',

    'shield.fill':
      'shield',

    sparkles:
      'auto_awesome',

    'leaf.fill':
      'eco',

    'gearshape.2.fill':
      'precision_manufacturing',

    cpu:
      'memory',
  };


function resolveName(
  name:
    PlatformName,
) {
  const raw =
    typeof name ===
    'string'
      ? name
      : name.web ??
        name.android ??
        name.ios ??
        '';

  return (
    symbolAliases[
      raw
    ] ??
    raw
  );
}


function IconArtwork({
  name,
  color,
}: {
  name:
    string;

  color:
    string;
}) {
  const stroke = {
    fill:
      'none',

    stroke:
      color,

    strokeWidth:
      1.9,

    strokeLinecap:
      'round' as const,

    strokeLinejoin:
      'round' as const,
  };


  switch (
    name
  ) {
    case 'arrow_forward':
      return (
        <>
          <Line
            x1="4.5"
            y1="12"
            x2="19"
            y2="12"
            {...stroke}
          />

          <Polyline
            points="13,6 19,12 13,18"
            {...stroke}
          />
        </>
      );


    case 'chevron_left':
      return (
        <Polyline
          points="14.5,5.5 8,12 14.5,18.5"
          {...stroke}
        />
      );


    case 'chevron_right':
      return (
        <Polyline
          points="9.5,5.5 16,12 9.5,18.5"
          {...stroke}
        />
      );


    case 'expand_more':
      return (
        <Polyline
          points="6,9 12,15 18,9"
          {...stroke}
        />
      );


    case 'expand_less':
      return (
        <Polyline
          points="6,15 12,9 18,15"
          {...stroke}
        />
      );


    case 'close':
      return (
        <>
          <Line
            x1="6"
            y1="6"
            x2="18"
            y2="18"
            {...stroke}
          />

          <Line
            x1="18"
            y1="6"
            x2="6"
            y2="18"
            {...stroke}
          />
        </>
      );


    case 'check':
      return (
        <Polyline
          points="5,12.5 10,17 19,7"
          {...stroke}
        />
      );


    case 'done_all':
      return (
        <>
          <Polyline
            points="2.8,12.5 7.3,17 16.3,7"
            {...stroke}
          />

          <Polyline
            points="9,13.5 12,17 21,7"
            {...stroke}
          />
        </>
      );


    case 'bookmark':
      return (
        <Path
          d="M7 4.5c0-1 .8-1.8 1.8-1.8h6.4c1 0 1.8.8 1.8 1.8v16l-5-3.2-5 3.2z"
          {...stroke}
        />
      );


    case 'search':
      return (
        <>
          <Circle
            cx="10.5"
            cy="10.5"
            r="5.7"
            {...stroke}
          />

          <Line
            x1="14.8"
            y1="14.8"
            x2="20"
            y2="20"
            {...stroke}
          />
        </>
      );


    case 'tune':
      return (
        <>
          <Line
            x1="4"
            y1="6.5"
            x2="20"
            y2="6.5"
            {...stroke}
          />

          <Circle
            cx="9"
            cy="6.5"
            r="1.6"
            fill="#FFFFFF"
            stroke={color}
            strokeWidth="1.8"
          />

          <Line
            x1="4"
            y1="12"
            x2="20"
            y2="12"
            {...stroke}
          />

          <Circle
            cx="15"
            cy="12"
            r="1.6"
            fill="#FFFFFF"
            stroke={color}
            strokeWidth="1.8"
          />

          <Line
            x1="4"
            y1="17.5"
            x2="20"
            y2="17.5"
            {...stroke}
          />

          <Circle
            cx="11"
            cy="17.5"
            r="1.6"
            fill="#FFFFFF"
            stroke={color}
            strokeWidth="1.8"
          />
        </>
      );


    case 'person':
      return (
        <>
          <Circle
            cx="12"
            cy="8"
            r="3.2"
            {...stroke}
          />

          <Path
            d="M5.5 20c.7-4 3-6 6.5-6s5.8 2 6.5 6"
            {...stroke}
          />
        </>
      );


    case 'person_add':
      return (
        <>
          <Circle
            cx="9"
            cy="8"
            r="3"
            {...stroke}
          />

          <Path
            d="M3.5 19c.6-3.7 2.6-5.5 5.5-5.5 2.1 0 3.8.9 4.7 2.7"
            {...stroke}
          />

          <Line
            x1="18"
            y1="10.5"
            x2="18"
            y2="17.5"
            {...stroke}
          />

          <Line
            x1="14.5"
            y1="14"
            x2="21.5"
            y2="14"
            {...stroke}
          />
        </>
      );


    case 'group_add':
      return (
        <>
          <Circle
            cx="8"
            cy="8"
            r="2.7"
            {...stroke}
          />

          <Circle
            cx="14"
            cy="9"
            r="2.3"
            {...stroke}
          />

          <Path
            d="M2.8 19c.5-3.3 2.2-5 5.2-5 2.4 0 4 .9 4.8 2.8"
            {...stroke}
          />

          <Line
            x1="18.5"
            y1="13"
            x2="18.5"
            y2="19"
            {...stroke}
          />

          <Line
            x1="15.5"
            y1="16"
            x2="21.5"
            y2="16"
            {...stroke}
          />
        </>
      );


    case 'notifications':
      return (
        <>
          <Path
            d="M6.5 16.5h11l-1.4-2.1V10a4.1 4.1 0 0 0-8.2 0v4.4z"
            {...stroke}
          />

          <Path
            d="M10 19a2.2 2.2 0 0 0 4 0"
            {...stroke}
          />
        </>
      );


    case 'notifications_off':
      return (
        <>
          <Path
            d="M8.2 7.5A4.2 4.2 0 0 1 16.1 10v3.4"
            {...stroke}
          />

          <Path
            d="M7.9 14.4 6.5 16.5h9.2"
            {...stroke}
          />

          <Path
            d="M10 19a2.2 2.2 0 0 0 4 0"
            {...stroke}
          />

          <Line
            x1="4"
            y1="4"
            x2="20"
            y2="20"
            {...stroke}
          />
        </>
      );


    case 'schedule':
      return (
        <>
          <Circle
            cx="12"
            cy="12"
            r="8"
            {...stroke}
          />

          <Line
            x1="12"
            y1="7"
            x2="12"
            y2="12"
            {...stroke}
          />

          <Line
            x1="12"
            y1="12"
            x2="16"
            y2="14"
            {...stroke}
          />
        </>
      );


    case 'history':
      return (
        <>
          <Path
            d="M5.2 8H2.8V5.5"
            {...stroke}
          />

          <Path
            d="M4.2 7.3A8 8 0 1 1 4 16"
            {...stroke}
          />

          <Line
            x1="12"
            y1="8"
            x2="12"
            y2="12.2"
            {...stroke}
          />

          <Line
            x1="12"
            y1="12.2"
            x2="15.5"
            y2="14"
            {...stroke}
          />
        </>
      );


    case 'calendar_month':
      return (
        <>
          <Rect
            x="4"
            y="5.5"
            width="16"
            height="14.5"
            rx="2"
            {...stroke}
          />

          <Line
            x1="4"
            y1="9.5"
            x2="20"
            y2="9.5"
            {...stroke}
          />

          <Line
            x1="8"
            y1="3.5"
            x2="8"
            y2="7"
            {...stroke}
          />

          <Line
            x1="16"
            y1="3.5"
            x2="16"
            y2="7"
            {...stroke}
          />
        </>
      );


    case 'inventory_2':
      return (
        <>
          <Rect
            x="4"
            y="6"
            width="16"
            height="14"
            rx="2"
            {...stroke}
          />

          <Path
            d="M3.5 6 6 3.5h12L20.5 6"
            {...stroke}
          />

          <Line
            x1="9"
            y1="11"
            x2="15"
            y2="11"
            {...stroke}
          />
        </>
      );


    case 'list':
      return (
        <>
          <Line
            x1="9"
            y1="7"
            x2="20"
            y2="7"
            {...stroke}
          />

          <Line
            x1="9"
            y1="12"
            x2="20"
            y2="12"
            {...stroke}
          />

          <Line
            x1="9"
            y1="17"
            x2="20"
            y2="17"
            {...stroke}
          />

          <Circle
            cx="5"
            cy="7"
            r="1"
            fill={color}
          />

          <Circle
            cx="5"
            cy="12"
            r="1"
            fill={color}
          />

          <Circle
            cx="5"
            cy="17"
            r="1"
            fill={color}
          />
        </>
      );


    case 'business':
      return (
        <>
          <Rect
            x="4"
            y="4"
            width="10"
            height="16"
            rx="1.5"
            {...stroke}
          />

          <Path
            d="M14 9h6v11h-6"
            {...stroke}
          />

          <Line
            x1="7"
            y1="8"
            x2="11"
            y2="8"
            {...stroke}
          />

          <Line
            x1="7"
            y1="12"
            x2="11"
            y2="12"
            {...stroke}
          />

          <Line
            x1="7"
            y1="16"
            x2="11"
            y2="16"
            {...stroke}
          />
        </>
      );


    case 'factory':
      return (
        <>
          <Path
            d="M3.5 20V10l5 3V9l5 3V7l7 4v9z"
            {...stroke}
          />

          <Line
            x1="7"
            y1="16"
            x2="7"
            y2="18"
            {...stroke}
          />

          <Line
            x1="12"
            y1="16"
            x2="12"
            y2="18"
            {...stroke}
          />

          <Line
            x1="17"
            y1="15"
            x2="17"
            y2="18"
            {...stroke}
          />
        </>
      );


    case 'settings':
    case 'precision_manufacturing':
      return (
        <>
          <Circle
            cx="12"
            cy="12"
            r="3.1"
            {...stroke}
          />

          <Circle
            cx="12"
            cy="12"
            r="7"
            {...stroke}
          />

          <Line
            x1="12"
            y1="2.5"
            x2="12"
            y2="5"
            {...stroke}
          />

          <Line
            x1="12"
            y1="19"
            x2="12"
            y2="21.5"
            {...stroke}
          />

          <Line
            x1="2.5"
            y1="12"
            x2="5"
            y2="12"
            {...stroke}
          />

          <Line
            x1="19"
            y1="12"
            x2="21.5"
            y2="12"
            {...stroke}
          />
        </>
      );


    case 'logout':
      return (
        <>
          <Path
            d="M10 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H10"
            {...stroke}
          />

          <Line
            x1="9"
            y1="12"
            x2="20"
            y2="12"
            {...stroke}
          />

          <Polyline
            points="16,8 20,12 16,16"
            {...stroke}
          />
        </>
      );


    case 'lock':
      return (
        <>
          <Rect
            x="5"
            y="10"
            width="14"
            height="10"
            rx="2"
            {...stroke}
          />

          <Path
            d="M8 10V7.7a4 4 0 0 1 8 0V10"
            {...stroke}
          />

          <Circle
            cx="12"
            cy="15"
            r="1"
            fill={color}
          />
        </>
      );


    case 'key':
      return (
        <>
          <Circle
            cx="8"
            cy="12"
            r="3.5"
            {...stroke}
          />

          <Line
            x1="11.5"
            y1="12"
            x2="21"
            y2="12"
            {...stroke}
          />

          <Line
            x1="17"
            y1="12"
            x2="17"
            y2="15"
            {...stroke}
          />

          <Line
            x1="20"
            y1="12"
            x2="20"
            y2="14"
            {...stroke}
          />
        </>
      );


    case 'help':
      return (
        <>
          <Circle
            cx="12"
            cy="12"
            r="8.5"
            {...stroke}
          />

          <Path
            d="M9.6 9.2a2.7 2.7 0 1 1 4.6 1.9c-1.2 1-2.2 1.5-2.2 3"
            {...stroke}
          />

          <Circle
            cx="12"
            cy="17.2"
            r=".9"
            fill={color}
          />
        </>
      );


    case 'info':
      return (
        <>
          <Circle
            cx="12"
            cy="12"
            r="8.5"
            {...stroke}
          />

          <Circle
            cx="12"
            cy="8"
            r="1"
            fill={color}
          />

          <Line
            x1="12"
            y1="11"
            x2="12"
            y2="17"
            {...stroke}
          />
        </>
      );


    case 'warning':
      return (
        <>
          <Polygon
            points="12,3.5 21,20 3,20"
            {...stroke}
          />

          <Line
            x1="12"
            y1="9"
            x2="12"
            y2="14"
            {...stroke}
          />

          <Circle
            cx="12"
            cy="17"
            r=".9"
            fill={color}
          />
        </>
      );


    case 'delete':
      return (
        <>
          <Path
            d="M6.5 8h11l-.8 12h-9.4z"
            {...stroke}
          />

          <Line
            x1="5"
            y1="6"
            x2="19"
            y2="6"
            {...stroke}
          />

          <Path
            d="M9 6V4h6v2"
            {...stroke}
          />
        </>
      );


    case 'content_copy':
      return (
        <>
          <Rect
            x="8"
            y="7"
            width="11"
            height="13"
            rx="2"
            {...stroke}
          />

          <Path
            d="M16 7V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2"
            {...stroke}
          />
        </>
      );


    case 'open_in_new':
      return (
        <>
          <Path
            d="M10 5H5.5A1.5 1.5 0 0 0 4 6.5v12A1.5 1.5 0 0 0 5.5 20h12a1.5 1.5 0 0 0 1.5-1.5V14"
            {...stroke}
          />

          <Line
            x1="12"
            y1="12"
            x2="20"
            y2="4"
            {...stroke}
          />

          <Polyline
            points="14.5,4 20,4 20,9.5"
            {...stroke}
          />
        </>
      );


    case 'north_east':
      return (
        <>
          <Line
            x1="6"
            y1="18"
            x2="18"
            y2="6"
            {...stroke}
          />

          <Polyline
            points="10,6 18,6 18,14"
            {...stroke}
          />
        </>
      );


    case 'auto_awesome':
      return (
        <>
          <Path
            d="m12 3 1.3 4.2L17.5 9l-4.2 1.8L12 15l-1.3-4.2L6.5 9l4.2-1.8z"
            {...stroke}
          />

          <Path
            d="m18.5 14 .7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7z"
            {...stroke}
          />
        </>
      );


    case 'bolt':
      return (
        <Polygon
          points="13.5,2.5 5.8,13 11.2,13 10.5,21.5 18.2,10.5 12.8,10.5"
          {...stroke}
        />
      );


    case 'memory':
      return (
        <>
          <Rect
            x="6"
            y="6"
            width="12"
            height="12"
            rx="2"
            {...stroke}
          />

          <Rect
            x="9"
            y="9"
            width="6"
            height="6"
            rx="1"
            {...stroke}
          />

          <Line
            x1="8"
            y1="3.5"
            x2="8"
            y2="6"
            {...stroke}
          />

          <Line
            x1="12"
            y1="3.5"
            x2="12"
            y2="6"
            {...stroke}
          />

          <Line
            x1="16"
            y1="3.5"
            x2="16"
            y2="6"
            {...stroke}
          />

          <Line
            x1="8"
            y1="18"
            x2="8"
            y2="20.5"
            {...stroke}
          />

          <Line
            x1="12"
            y1="18"
            x2="12"
            y2="20.5"
            {...stroke}
          />

          <Line
            x1="16"
            y1="18"
            x2="16"
            y2="20.5"
            {...stroke}
          />
        </>
      );


    case 'public':
      return (
        <>
          <Circle
            cx="12"
            cy="12"
            r="8.5"
            {...stroke}
          />

          <Ellipse
            cx="12"
            cy="12"
            rx="4"
            ry="8.5"
            {...stroke}
          />

          <Line
            x1="3.8"
            y1="12"
            x2="20.2"
            y2="12"
            {...stroke}
          />

          <Path
            d="M5.5 7.5h13"
            {...stroke}
          />

          <Path
            d="M5.5 16.5h13"
            {...stroke}
          />
        </>
      );


    case 'school':
      return (
        <>
          <Polygon
            points="3,9 12,4.5 21,9 12,13.5"
            {...stroke}
          />

          <Path
            d="M7 11.2v5.2c3 2.2 7 2.2 10 0v-5.2"
            {...stroke}
          />

          <Line
            x1="21"
            y1="9"
            x2="21"
            y2="15"
            {...stroke}
          />
        </>
      );


    case 'shield':
      return (
        <Path
          d="M12 3.5 19 6v5.3c0 4.3-2.8 7.5-7 9.2-4.2-1.7-7-4.9-7-9.2V6z"
          {...stroke}
        />
      );


    case 'eco':
      return (
        <>
          <Path
            d="M19.5 4.5C10 4.4 5.2 8.4 5.2 14c0 3.2 2.2 5.5 5.2 5.5 5.4 0 8.9-5.4 9.1-15z"
            {...stroke}
          />

          <Path
            d="M6.5 18c2.4-4.4 5.6-7.1 10.3-9"
            {...stroke}
          />
        </>
      );


    case 'euro':
      return (
        <SvgText
          x="12"
          y="16"
          fill={
            color
          }
          fontSize="16"
          fontWeight="700"
          textAnchor="middle"
        >
          €
        </SvgText>
      );


    default:
      /*
       * Anche se in futuro aggiungiamo un'icona
       * che non abbiamo ancora mappato,
       * sul browser NON mostriamo mai il
       * classico quadratino del font mancante.
       */
      return (
        <>
          <Circle
            cx="12"
            cy="12"
            r="8"
            {...stroke}
          />

          <Circle
            cx="12"
            cy="12"
            r="1.4"
            fill={
              color
            }
          />
        </>
      );
  }
}


export function SymbolView({
  name,
  tintColor =
    '#111111',
  size =
    24,
  style,
  fallback,
}: SymbolViewProps) {
  const resolvedName =
    resolveName(
      name,
    );

  if (
    !resolvedName &&
    fallback
  ) {
    return (
      <>
        {fallback}
      </>
    );
  }

  const color =
    typeof tintColor ===
    'string'
      ? tintColor
      : '#111111';

  return (
    <View
      pointerEvents="none"
      style={[
        {
          width:
            size,

          height:
            size,

          alignItems:
            'center',

          justifyContent:
            'center',

          flexShrink:
            0,
        },

        style,
      ]}
    >
      <Svg
        width={
          size
        }
        height={
          size
        }
        viewBox="0 0 24 24"
      >
        <IconArtwork
          name={
            resolvedName
          }
          color={
            color
          }
        />
      </Svg>
    </View>
  );
}


export default SymbolView;