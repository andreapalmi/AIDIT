import {
    type ComponentProps,
} from 'react';

import {
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import {
    LinearGradient,
} from 'expo-linear-gradient';

import {
    SymbolView,
} from 'expo-symbols';

import {
    SafeAreaView,
} from 'react-native-safe-area-context';

import Animated, {
    Easing,
    FadeInDown,
} from 'react-native-reanimated';

import {
    AiditAgent,
} from '@/components/aidit/AiditAgent';

import {
    ConfindustriaLogo,
} from '@/components/branding/ConfindustriaLogo';

import {
    AiditColors,
} from '@/constants/aidit-theme';

type SymbolName =
  ComponentProps<
    typeof SymbolView
  >['name'];

type Step = {
  number:
    string;

  title:
    string;

  text:
    string;

  icon:
    SymbolName;
};

const steps:
  Step[] = [
  {
    number:
      '1',

    title:
      'Controlla',

    text:
      'Cerca i nuovi bandi sui portali Confindustria.',

    icon: {
      ios:
        'magnifyingglass',

      android:
        'search',

      web:
        'search',
    },
  },

  {
    number:
      '2',

    title:
      'Sceglie',

    text:
      'Tiene solo le opportunità adatte alla tua azienda.',

    icon: {
      ios:
        'line.3.horizontal.decrease',

      android:
        'filter_alt',

      web:
        'filter_alt',
    },
  },

  {
    number:
      '3',

    title:
      'Ti avvisa',

    text:
      'I bandi utili compaiono nella sezione Bandi e ricevi una notifica.',

    icon: {
      ios:
        'bell.fill',

      android:
        'notifications',

      web:
        'notifications',
    },
  },
];

export default function HowItWorksScreen() {
  return (
    <View
      style={
        styles.root
      }>
      <SafeAreaView
        style={
          styles.safeArea
        }
        edges={[
          'top',
        ]}>

        <ScrollView
          showsVerticalScrollIndicator={
            false
          }
          contentContainerStyle={
            styles.content
          }>

          <Animated.View
            entering={
              FadeInDown
                .duration(
                  330,
                )
                .easing(
                  Easing.out(
                    Easing.cubic,
                  ),
                )
            }
            style={
              styles.intro
            }>

            <Text
              style={
                styles.title
              }>
              Come funziona AIDIT
            </Text>

            <Text
              style={
                styles.subtitle
              }>
              Tu non devi cercare i bandi.
              Lo fa AIDIT.
            </Text>

          </Animated.View>

          <Animated.View
            entering={
              FadeInDown
                .duration(
                  360,
                )
                .delay(
                  70,
                )
                .easing(
                  Easing.out(
                    Easing.cubic,
                  ),
                )
            }>

            <LinearGradient
              colors={[
                '#071B37',
                '#0B326E',
              ]}
              start={{
                x:
                  0,

                y:
                  0,
              }}
              end={{
                x:
                  1,

                y:
                  1,
              }}
              style={
                styles.flow
              }>

              <View
                style={
                  styles.flowGlow
                }
              />

              <View
                style={
                  styles.flowNode
                }>

                <View
                  style={
                    styles.logoCircle
                  }>
                  <ConfindustriaLogo
                    tone="aidit"
                    style={
                      styles.logo
                    }
                  />
                </View>

                <Text
                  style={
                    styles.flowLabel
                  }>
                  Confindustria
                </Text>

              </View>

              <Text
                style={
                  styles.arrow
                }>
                →
              </Text>

              <View
                style={[
                  styles.flowNode,
                  styles.aiditNode,
                ]}>

                <View
                  style={
                    styles.agentWrap
                  }>
                  <AiditAgent
                    size={48}
                  />
                </View>

                <Text
                  style={[
                    styles.flowLabel,
                    styles.flowLabelStrong,
                  ]}>
                  AIDIT
                </Text>

              </View>

              <Text
                style={
                  styles.arrow
                }>
                →
              </Text>

              <View
                style={
                  styles.flowNode
                }>

                <View
                  style={
                    styles.resultCircle
                  }>
                  <SymbolView
                    name={{
                      ios:
                        'bookmark.fill',

                      android:
                        'bookmark',

                      web:
                        'bookmark',
                    }}
                    tintColor={
                      AiditColors.blue
                    }
                    size={26}
                  />
                </View>

                <Text
                  style={
                    styles.flowLabel
                  }>
                  I tuoi bandi
                </Text>

              </View>

            </LinearGradient>

          </Animated.View>

          <View
            style={
              styles.steps
            }>

            <Text
              style={
                styles.stepsIntro
              }>
              In pratica fa 3 cose:
            </Text>

            {steps.map(
              (
                step,
                index,
              ) => (
                <Animated.View
                  key={
                    step.number
                  }
                  entering={
                    FadeInDown
                      .duration(
                        320,
                      )
                      .delay(
                        140 +
                          index *
                            70,
                      )
                      .easing(
                        Easing.out(
                          Easing.cubic,
                        ),
                      )
                  }>

                  <View
                    style={
                      styles.step
                    }>

                    <View
                      style={
                        styles.stepNumber
                      }>
                      <Text
                        style={
                          styles.stepNumberText
                        }>
                        {step.number}
                      </Text>
                    </View>

                    <View
                      style={
                        styles.stepIcon
                      }>
                      <SymbolView
                        name={
                          step.icon
                        }
                        tintColor={
                          AiditColors.blue
                        }
                        size={23}
                      />
                    </View>

                    <View
                      style={
                        styles.stepBody
                      }>
                      <Text
                        style={
                          styles.stepTitle
                        }>
                        {step.title}
                      </Text>

                      <Text
                        style={
                          styles.stepText
                        }>
                        {step.text}
                      </Text>
                    </View>

                  </View>

                  {index <
                    steps.length -
                      1 && (
                    <View
                      style={
                        styles.stepConnector
                      }>
                      <View
                        style={
                          styles.connectorLine
                        }
                      />

                      <Text
                        style={
                          styles.connectorArrow
                        }>
                        ↓
                      </Text>
                    </View>
                  )}

                </Animated.View>
              ),
            )}

          </View>

          <Animated.View
            entering={
              FadeInDown
                .duration(
                  340,
                )
                .delay(
                  380,
                )
            }
            style={
              styles.finalArea
            }>

            <View
              style={
                styles.finalAgent
              }>
              <AiditAgent
                size={40}
              />
            </View>

            <View
              style={
                styles.finalBody
              }>
              <Text
                style={
                  styles.finalTitle
                }>
                Tu apri Bandi.
              </Text>

              <Text
                style={
                  styles.finalText
                }>
                AIDIT fa il resto.
              </Text>
            </View>

          </Animated.View>

        </ScrollView>

      </SafeAreaView>
    </View>
  );
}

const styles =
  StyleSheet.create({
    root: {
      flex:
        1,

      backgroundColor:
        '#F4F7FB',
    },

    safeArea: {
      flex:
        1,
    },

    content: {
      paddingHorizontal:
        18,

      paddingTop:
        18,

      paddingBottom:
        132,
    },

    intro: {
      alignItems:
        'center',

      paddingHorizontal:
        18,

      marginBottom:
        22,
    },

    title: {
      color:
        AiditColors.navy,

      fontSize:
        28,

      lineHeight:
        32,

      fontWeight:
        '900',

      letterSpacing:
        -0.8,

      textAlign:
        'center',
    },

    subtitle: {
      marginTop:
        7,

      color:
        '#687B91',

      fontSize:
        14,

      lineHeight:
        20,

      fontWeight:
        '600',

      textAlign:
        'center',
    },

    flow: {
      position:
        'relative',

      overflow:
        'hidden',

      minHeight:
        160,

      flexDirection:
        'row',

      alignItems:
        'center',

      justifyContent:
        'space-between',

      paddingHorizontal:
        17,

      paddingVertical:
        20,

      borderRadius:
        27,

      shadowColor:
        '#071B37',

      shadowOpacity:
        0.16,

      shadowRadius:
        20,

      shadowOffset: {
        width:
          0,

        height:
          10,
      },
    },

    flowGlow: {
      position:
        'absolute',

      width:
        170,

      height:
        170,

      borderRadius:
        85,

      right:
        -70,

      top:
        -85,

      backgroundColor:
        'rgba(78,156,255,0.18)',
    },

    flowNode: {
      width:
        78,

      alignItems:
        'center',

      justifyContent:
        'center',
    },

    aiditNode: {
      width:
        76,
    },

    logoCircle: {
      width:
        60,

      height:
        60,

      borderRadius:
        19,

      alignItems:
        'center',

      justifyContent:
        'center',

      backgroundColor:
        '#FFFFFF',
    },

    logo: {
      width:
        53,

      height:
        41,
    },

    agentWrap: {
      width:
        60,

      height:
        60,

      alignItems:
        'center',

      justifyContent:
        'center',
    },

    resultCircle: {
      width:
        60,

      height:
        60,

      borderRadius:
        19,

      alignItems:
        'center',

      justifyContent:
        'center',

      backgroundColor:
        '#FFFFFF',
    },

    flowLabel: {
      marginTop:
        8,

      color:
        '#C6D4E7',

      fontSize:
        9,

      lineHeight:
        11,

      fontWeight:
        '800',

      textAlign:
        'center',
    },

    flowLabelStrong: {
      color:
        '#FFFFFF',
    },

    arrow: {
      marginTop:
        -19,

      color:
        '#75AFFF',

      fontSize:
        20,

      lineHeight:
        22,

      fontWeight:
        '700',
    },

    steps: {
      marginTop:
        30,
    },

    stepsIntro: {
      marginBottom:
        14,

      color:
        AiditColors.navy,

      fontSize:
        16,

      lineHeight:
        20,

      fontWeight:
        '900',
    },

    step: {
      minHeight:
        92,

      flexDirection:
        'row',

      alignItems:
        'center',

      paddingHorizontal:
        14,

      paddingVertical:
        14,

      borderRadius:
        20,

      backgroundColor:
        '#FFFFFF',

      borderWidth:
        1,

      borderColor:
        '#DEE7F1',

      shadowColor:
        '#17375E',

      shadowOpacity:
        0.04,

      shadowRadius:
        10,

      shadowOffset: {
        width:
          0,

        height:
          5,
      },
    },

    stepNumber: {
      width:
        28,

      height:
        28,

      borderRadius:
        14,

      alignItems:
        'center',

      justifyContent:
        'center',

      backgroundColor:
        AiditColors.navy,
    },

    stepNumberText: {
      color:
        '#FFFFFF',

      fontSize:
        11,

      fontWeight:
        '900',
    },

    stepIcon: {
      width:
        46,

      height:
        46,

      marginLeft:
        11,

      borderRadius:
        15,

      alignItems:
        'center',

      justifyContent:
        'center',

      backgroundColor:
        '#EAF3FF',
    },

    stepBody: {
      flex:
        1,

      minWidth:
        0,

      marginLeft:
        13,
    },

    stepTitle: {
      color:
        AiditColors.navy,

      fontSize:
        17,

      lineHeight:
        21,

      fontWeight:
        '900',
    },

    stepText: {
      marginTop:
        3,

      color:
        '#74859A',

      fontSize:
        11,

      lineHeight:
        16,

      fontWeight:
        '500',
    },

    stepConnector: {
      height:
        29,

      alignItems:
        'center',

      justifyContent:
        'center',
    },

    connectorLine: {
      position:
        'absolute',

      top:
        0,

      bottom:
        0,

      width:
        2,

      backgroundColor:
        '#D6E1EE',
    },

    connectorArrow: {
      color:
        AiditColors.blue,

      fontSize:
        16,

      fontWeight:
        '800',

      backgroundColor:
        '#F4F7FB',
    },

    finalArea: {
      marginTop:
        24,

      flexDirection:
        'row',

      alignItems:
        'center',

      minHeight:
        78,

      paddingHorizontal:
        15,

      borderRadius:
        21,

      backgroundColor:
        '#E7F1FF',

      borderWidth:
        1,

      borderColor:
        '#CADFFA',
    },

    finalAgent: {
      width:
        54,

      height:
        54,

      alignItems:
        'center',

      justifyContent:
        'center',
    },

    finalBody: {
      marginLeft:
        9,
    },

    finalTitle: {
      color:
        AiditColors.navy,

      fontSize:
        15,

      fontWeight:
        '900',
    },

    finalText: {
      marginTop:
        2,

      color:
        AiditColors.blue,

      fontSize:
        12,

      fontWeight:
        '800',
    },
  });