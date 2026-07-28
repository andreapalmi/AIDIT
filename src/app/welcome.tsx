import {
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import {
    LinearGradient,
} from 'expo-linear-gradient';

import {
    useRouter,
} from 'expo-router';

import {
    SafeAreaView,
} from 'react-native-safe-area-context';

import {
    AiditAgent,
} from '@/components/aidit/AiditAgent';

import {
    ConfindustriaLogo,
} from '@/components/branding/ConfindustriaLogo';

import {
    AiditColors,
} from '@/constants/aidit-theme';


export default function WelcomeScreen() {
  const router =
    useRouter();


  function handleContinue() {
    router.push({
      pathname:
        '/access',

      params: {
        mode:
          'register',
      },
    });
  }


  function handleLogin() {
    router.push({
      pathname:
        '/access',

      params: {
        mode:
          'login',
      },
    });
  }


  return (
    <View
      style={
        styles.root
      }>


      <LinearGradient
        colors={[
          '#FFFFFF',
          '#F5F9FF',
          '#EDF4FD',
        ]}
        locations={[
          0,
          0.55,
          1,
        ]}
        style={
          StyleSheet.absoluteFill
        }
      />


      <SafeAreaView
        style={
          styles.safeArea
        }>


        <View
          style={
            styles.header
          }>


          <ConfindustriaLogo
            tone="aidit"
            style={
              styles.logo
            }
          />


          <Text
            style={
              styles.aiditText
            }>
            AIDIT
          </Text>


        </View>


        <View
          style={
            styles.content
          }>


          <View
            style={
              styles.agentArea
            }>


            <View
              style={
                styles.glowLarge
              }
            />


            <View
              style={
                styles.glowSmall
              }
            />


            <View
              style={
                styles.agentContainer
              }>


              <AiditAgent
                size={
                  88
                }
              />


            </View>


          </View>


          <Text
            style={
              styles.title
            }>
            Prepariamo AIDIT per te
          </Text>


          <Text
            style={
              styles.description
            }>
            Ti chiediamo solo poche informazioni sulla tua azienda, così AIDIT può mostrarti le opportunità più adatte.
          </Text>


        </View>


        <View
          style={
            styles.bottom
          }>


          <Pressable
            accessibilityRole="button"
            onPress={
              handleContinue
            }
            style={({
              pressed,
            }) => [
              styles.continueWrap,

              pressed &&
                styles.pressed,
            ]}>


            <LinearGradient
              colors={[
                AiditColors.blue,
                AiditColors.blue2,
              ]}
              start={{
                x: 0,
                y: 0,
              }}
              end={{
                x: 1,
                y: 1,
              }}
              style={
                styles.continueButton
              }>


              <Text
                style={
                  styles.continueText
                }>
                Continua
              </Text>


            </LinearGradient>


          </Pressable>


          <Pressable
            accessibilityRole="button"
            hitSlop={
              10
            }
            onPress={
              handleLogin
            }
            style={
              styles.loginButton
            }>


            <Text
              style={
                styles.loginText
              }>
              Hai già un account?{' '}

              <Text
                style={
                  styles.loginLink
                }>
                Accedi
              </Text>
            </Text>


          </Pressable>


        </View>


      </SafeAreaView>


    </View>
  );
}


const styles =
  StyleSheet.create({
    root: {
      flex: 1,

      backgroundColor:
        '#F5F9FF',
    },


    safeArea: {
      flex: 1,

      paddingHorizontal:
        24,
    },


    header: {
      height: 72,

      flexDirection:
        'row',

      alignItems:
        'center',

      justifyContent:
        'center',

      gap: 8,
    },


    logo: {
      width: 34,

      height: 34,
    },


    aiditText: {
      color:
        AiditColors.navy,

      fontSize: 16,

      lineHeight: 20,

      fontWeight:
        '800',

      letterSpacing:
        1.2,
    },


    content: {
      flex: 1,

      alignItems:
        'center',

      justifyContent:
        'center',

      paddingHorizontal:
        8,

      paddingBottom:
        28,
    },


    agentArea: {
      width: 150,

      height: 150,

      alignItems:
        'center',

      justifyContent:
        'center',

      marginBottom:
        26,
    },


    glowLarge: {
      position:
        'absolute',

      width: 150,

      height: 150,

      borderRadius: 75,

      backgroundColor:
        'rgba(13, 99, 243, 0.045)',
    },


    glowSmall: {
      position:
        'absolute',

      width: 116,

      height: 116,

      borderRadius: 58,

      backgroundColor:
        'rgba(13, 99, 243, 0.065)',
    },


    agentContainer: {
      width: 104,

      height: 104,

      borderRadius: 52,

      alignItems:
        'center',

      justifyContent:
        'center',

      backgroundColor:
        'rgba(255, 255, 255, 0.72)',

      shadowColor:
        '#0D63F3',

      shadowOffset: {
        width: 0,
        height: 12,
      },

      shadowOpacity:
        0.1,

      shadowRadius:
        30,

      elevation:
        5,
    },


    title: {
      maxWidth: 330,

      color:
        AiditColors.navy,

      fontSize: 28,

      lineHeight: 34,

      fontWeight:
        '800',

      textAlign:
        'center',

      letterSpacing:
        -0.4,
    },


    description: {
      maxWidth: 345,

      marginTop: 12,

      color:
        AiditColors.muted,

      fontSize: 15,

      lineHeight: 22,

      fontWeight:
        '400',

      textAlign:
        'center',
    },


    bottom: {
      width:
        '100%',

      paddingBottom:
        18,
    },


    continueWrap: {
      width:
        '100%',

      borderRadius:
        17,

      overflow:
        'hidden',

      shadowColor:
        '#0D63F3',

      shadowOffset: {
        width: 0,
        height: 8,
      },

      shadowOpacity:
        0.16,

      shadowRadius:
        18,

      elevation:
        5,
    },


    continueButton: {
      height:
        56,

      borderRadius:
        17,

      alignItems:
        'center',

      justifyContent:
        'center',
    },


    continueText: {
      color:
        '#FFFFFF',

      fontSize:
        16,

      lineHeight:
        20,

      fontWeight:
        '800',

      letterSpacing:
        0.1,
    },


    loginButton: {
      alignSelf:
        'center',

      paddingHorizontal:
        12,

      paddingVertical:
        12,

      marginTop:
        7,
    },


    loginText: {
      color:
        AiditColors.muted,

      fontSize:
        13,

      lineHeight:
        18,

      fontWeight:
        '500',
    },


    loginLink: {
      color:
        AiditColors.blue,

      fontWeight:
        '800',
    },


    pressed: {
      opacity:
        0.78,
    },
  });