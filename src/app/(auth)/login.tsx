import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../../service/firebase';

export default function Login() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {

    if (!email.trim() || !password) {
      Alert.alert('Missing Fields', 'Please enter your email and password.');
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email.trim())) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }

    try {
      setLoading(true);

      await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

      router.replace('/(dashboard)/home');

    } catch (error: any) {

      let errorMessage = 'Something went wrong. Please try again.';

      if (
        error.code === 'auth/invalid-credential' ||
        error.code === 'auth/wrong-password' ||
        error.code === 'auth/user-not-found'
      ) {
        errorMessage = 'Invalid email or password.';
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = 'Please enter a valid email address.';
      } else if (error.code === 'auth/too-many-requests') {
        errorMessage = 'Too many attempts. Please try again later.';
      } else if (error.code === 'auth/network-request-failed') {
        errorMessage = 'Please check your internet connection.';
      }

      Alert.alert('Login Failed', errorMessage);

    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.content}>

           
            <View style={styles.header}>
              <View style={styles.logoContainer}>
                <Text style={styles.logoMemo}>Memo</Text>
                <Text style={styles.logoTrail}>Trail</Text>
              </View>

              <Text style={styles.tagline}>
                Every Journey Leaves a Memory.
              </Text>
            </View>

            
            <View style={styles.welcomeContainer}>
              <View style={styles.welcomeBadge}>
                <Text style={styles.badgeText}>WELCOME BACK</Text>
              </View>

              <Text style={styles.welcomeTitle}>
                Hello Again!
              </Text>

              <Text style={styles.description}>
                Sign in to continue your memory journey.
              </Text>
            </View>

            <View style={styles.form}>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Email Address</Text>

                <TextInput
                  style={styles.input}
                  placeholder="Enter your email"
                  placeholderTextColor="#A0A0A0"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={email}
                  onChangeText={setEmail}
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Password</Text>

                <View style={styles.passwordContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Enter your password"
                    placeholderTextColor="#A0A0A0"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    value={password}
                    onChangeText={setPassword}
                  />

                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                  >
                    <Text style={styles.showPassword}>
                      {showPassword ? 'Hide' : 'Show'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity style={styles.loginButton} onPress={handleLogin} disabled={loading}>
                <Text style={styles.loginButtonText}>
                  {loading ? 'Logging In...' : 'Login'}
                </Text>
              </TouchableOpacity>
            </View>


            <View style={styles.registerContainer}>
              <Text style={styles.registerText}>
                Don't have an account?
              </Text>

              <TouchableOpacity
                onPress={() => router.push('/(auth)/register')}
              >
                <Text style={styles.registerLink}>
                  {' '}Register
                </Text>
              </TouchableOpacity>
            </View>


            <Text style={styles.footer}>
              Your memories, beautifully preserved.
            </Text>

          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  container: {
    flex: 1,
  },

  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },

  content: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    paddingHorizontal: 28,
    paddingVertical: 35,
  },

  header: {
    alignItems: 'center',
    marginBottom: 55,
  },

  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  logoMemo: {
    fontSize: 39,
    fontWeight: 'bold',
    color: '#252525',
  },

  logoTrail: {
    fontSize: 39,
    fontWeight: 'bold',
    color: '#F5B900',
  },

  tagline: {
    fontSize: 13,
    color: '#888888',
    marginTop: 7,
    letterSpacing: 0.3,
  },

  welcomeContainer: {
    marginBottom: 32,
  },

  welcomeBadge: {
    backgroundColor: '#FFF6D8',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginBottom: 16,
  },

  badgeText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#C28B00',
    letterSpacing: 1,
  },

  welcomeTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#252525',
  },

  description: {
    fontSize: 14,
    color: '#777777',
    marginTop: 9,
    lineHeight: 21,
  },

  form: {
    width: '100%',
  },

  inputContainer: {
    marginBottom: 22,
  },

  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#252525',
    marginBottom: 10,
  },

  input: {
    height: 56,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 13,
    paddingHorizontal: 17,
    fontSize: 14,
    color: '#252525',
    backgroundColor: '#FFFFFF',
  },

  passwordContainer: {
    height: 56,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 17,
  },

  passwordInput: {
    flex: 1,
    fontSize: 14,
    color: '#252525',
  },

  showPassword: {
    fontSize: 13,
    fontWeight: '600',
    color: '#C28B00',
    paddingLeft: 10,
  },

  loginButton: {
    height: 56,
    backgroundColor: '#FFD43B',
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },

  loginButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#252525',
  },

  registerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 30,
  },

  registerText: {
    fontSize: 13,
    color: '#777777',
  },

  registerLink: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#D9A500',
  },

  footer: {
    fontSize: 12,
    color: '#AAAAAA',
    textAlign: 'center',
    marginTop: 45,
  },
});
