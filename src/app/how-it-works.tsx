import {
    useRouter,
} from 'expo-router';

import {
    LinearGradient,
} from 'expo-linear-gradient';

import {
    SymbolView,
} from 'expo-symbols';

import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import {
    SafeAreaView,
} from 'react-native-safe-area-context';

import {
    AiditSecondaryHeader,
} from '@/components/navigation/AiditSecondaryHeader';

import {
    AiditColors,
} from '@/constants/aidit-theme';


const flow = [
  {
    icon:
      'magnifyingglass',

    label:
      'Cerca',
  },

  {
    icon:
      'line.3.horizontal.decrease',

    label:
      'Seleziona',
  },

  {
    icon:
      'bell.fill',

    label:
      'Avvisa',
  },
] as const;


export default function HowItWorksScreen() {
  const router =
    useRouter();


  return (
    <View
      style={
        styles.root
      }>


      <LinearGradient
        colors={[
          '#F8FBFF',
          '#F1F6FC',
        ]}
        style={
          StyleSheet.absoluteFill
        }
      />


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


          <AiditSecondaryHeader
            current="how"
            title="Come funziona"
            description="Hai già configurato tutto. Ora AIDIT lavora per te."
            backTo="profile"
          />


          <View
            style={
              styles.mainCard
            }>


            <View
              style={
                styles.checkCircle
              }>


              <SymbolView
                name={{
                  ios:
                    'checkmark',

                  android:
                    'check',

                  web:
                    'check',
                }}
                tintColor={
                  AiditColors.blue
                }
                size={
                  18
                }
              />


            </View>


            <Text
              style={
                styles.mainTitle
              }>
              Da adesso non devi più cercare i bandi.
            </Text>


            <Text
              style={
                styles.mainText
              }>
              AIDIT controlla le opportunità e ti avvisa quando trova qualcosa adatto alla tua azienda.
            </Text>


          </View>


          <View
            style={
              styles.flow
            }>


            {flow.map(
              (
                item,
                index,
              ) => (
                <View
                  key={
                    item.label
                  }
                  style={
                    styles.flowGroup
                  }>


                  <View
                    style={
                      styles.flowItem
                    }>


                    <View
                      style={
                        styles.flowIcon
                      }>


                      <SymbolView
                        name={{
                          ios:
                            item.icon,

                          android:
                            item.icon,

                          web:
                            item.icon,
                        } as any}
                        tintColor={
                          AiditColors.blue
                        }
                        size={
                          16
                        }
                      />


                    </View>


                    <Text
                      style={
                        styles.flowText
                      }>
                      {item.label}
                    </Text>


                  </View>


                  {index !==
                  flow.length - 1 ? (
                    <SymbolView
                      name={{
                        ios:
                          'chevron.right',

                        android:
                          'chevron_right',

                        web:
                          'chevron_right',
                      }}
                      tintColor="#A1AFBE"
                      size={
                        12
                      }
                    />
                  ) : null}


                </View>
              ),
            )}


          </View>


          <Pressable
            accessibilityRole="button"
            onPress={() => {
              router.replace({
                pathname:
                  '/profile',

                params: {
                  from:
                    'how',
                },
              });
            }}
            style={({
              pressed,
            }) => [
              styles.configCard,

              pressed &&
                styles.pressed,
            ]}>


            <View
              style={
                styles.configIcon
              }>


              <SymbolView
                name={{
                  ios:
                    'slider.horizontal.3',

                  android:
                    'tune',

                  web:
                    'tune',
                }}
                tintColor="#5E7590"
                size={
                  16
                }
              />


            </View>


            <View
              style={
                styles.configBody
              }>


              <Text
                style={
                  styles.configTitle
                }>
                Vuoi cambiare cosa cerca?
              </Text>


              <Text
                style={
                  styles.configText
                }>
                Profilo → Azienda e bandi
              </Text>


            </View>


            <SymbolView
              name={{
                ios:
                  'chevron.right',

                android:
                  'chevron_right',

                web:
                  'chevron_right',
              }}
              tintColor="#92A1B1"
              size={
                14
              }
            />


          </Pressable>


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
        AiditColors.background,
    },


    safeArea: {
      flex:
        1,
    },


    content: {
      paddingHorizontal:
        18,

      paddingTop:
        13,

      paddingBottom:
        126,
    },


    mainCard: {
      alignItems:
        'center',

      paddingHorizontal:
        22,

      paddingVertical:
        22,

      borderRadius:
        21,

      backgroundColor:
        'rgba(255,255,255,0.88)',

      borderWidth:
        1,

      borderColor:
        'rgba(104,141,183,0.15)',
    },


    checkCircle: {
      width:
        43,

      height:
        43,

      alignItems:
        'center',

      justifyContent:
        'center',

      marginBottom:
        11,

      borderRadius:
        14,

      backgroundColor:
        '#EAF2FF',
    },


    mainTitle: {
      color:
        AiditColors.navy,

      fontSize:
        18,

      lineHeight:
        22,

      fontWeight:
        '900',

      letterSpacing:
        -0.35,

      textAlign:
        'center',
    },


    mainText: {
      maxWidth:
        280,

      marginTop:
        7,

      color:
        '#657A91',

      fontSize:
        10.5,

      lineHeight:
        15.5,

      fontWeight:
        '600',

      textAlign:
        'center',
    },


    flow: {
      flexDirection:
        'row',

      alignItems:
        'center',

      justifyContent:
        'center',

      marginTop:
        14,

      paddingHorizontal:
        8,

      paddingVertical:
        15,

      borderRadius:
        18,

      backgroundColor:
        'rgba(235,241,248,0.82)',
    },


    flowGroup: {
      flexDirection:
        'row',

      alignItems:
        'center',
    },


    flowItem: {
      width:
        76,

      alignItems:
        'center',
    },


    flowIcon: {
      width:
        34,

      height:
        34,

      alignItems:
        'center',

      justifyContent:
        'center',

      marginBottom:
        5,

      borderRadius:
        11,

      backgroundColor:
        '#FFFFFF',
    },


    flowText: {
      color:
        '#536B83',

      fontSize:
        8.5,

      lineHeight:
        11,

      fontWeight:
        '900',
    },


    configCard: {
      minHeight:
        66,

      flexDirection:
        'row',

      alignItems:
        'center',

      gap:
        10,

      marginTop:
        14,

      paddingHorizontal:
        13,

      borderRadius:
        17,

      backgroundColor:
        'rgba(255,255,255,0.70)',

      borderWidth:
        1,

      borderColor:
        'rgba(102,137,177,0.14)',
    },


    configIcon: {
      width:
        36,

      height:
        36,

      alignItems:
        'center',

      justifyContent:
        'center',

      borderRadius:
        11,

      backgroundColor:
        '#EDF3F9',
    },


    configBody: {
      flex:
        1,
    },


    configTitle: {
      color:
        '#405872',

      fontSize:
        10.5,

      lineHeight:
        14,

      fontWeight:
        '900',
    },


    configText: {
      marginTop:
        2,

      color:
        AiditColors.blue,

      fontSize:
        8.5,

      lineHeight:
        11,

      fontWeight:
        '800',
    },


    pressed: {
      opacity:
        0.62,

      transform: [
        {
          scale:
            0.985,
        },
      ],
    },
  });