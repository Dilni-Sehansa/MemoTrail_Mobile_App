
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
import { createUserWithEmailAndPassword,updateProfile } from 'firebase/auth';
import { auth } from '../../service/firebase';

export default function Register() {
  const router = useRouter();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {

    if (
      !firstName.trim() ||
      !lastName.trim() ||
      !email.trim() ||
      !password ||
      !confirmPassword
    ) {
      Alert.alert('Missing Fields', 'Please fill in all fields.');
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email.trim())) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }

    if (password.length < 6) {
      Alert.alert(
        'Weak Password',
        'Password must contain at least 6 characters.'
      );
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Password Mismatch', 'Passwords do not match.');
      return;
    }

    try {
      setLoading(true);

      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

      await updateProfile(userCredential.user, {
        displayName: `${firstName.trim()} ${lastName.trim()}`,
      });

      Alert.alert(
        'Registration Successful',
        'Your account has been created successfully.',
        [
          {
            text: 'OK',
            onPress: () => router.replace('/(auth)/login'),
          },
        ]
      );

    } catch (error: any) {

      let errorMessage = 'Something went wrong. Please try again.';

      if (error.code === 'auth/email-already-in-use') {
        errorMessage = 'This email is already registered.';
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = 'Please enter a valid email address.';
      } else if (error.code === 'auth/weak-password') {
        errorMessage = 'Please choose a stronger password.';
      } else if (error.code === 'auth/network-request-failed') {
        errorMessage = 'Please check your internet connection.';
      }

      Alert.alert('Registration Failed', errorMessage);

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
                <Text style={styles.badgeText}>JOIN MEMOTRAIL</Text>
              </View>

              <Text style={styles.welcomeTitle}>
                Create Account
              </Text>

              <Text style={styles.description}>
                Start your journey and save your memories.
              </Text>
            </View>

            <View style={styles.form}>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>First Name</Text>

                <TextInput
                  style={styles.input}
                  placeholder="Enter your first name"
                  placeholderTextColor="#A0A0A0"
                  autoCapitalize="words"
                  value={firstName}
                  onChangeText={setFirstName}
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Last Name</Text>

                <TextInput
                  style={styles.input}
                  placeholder="Enter your last name"
                  placeholderTextColor="#A0A0A0"
                  autoCapitalize="words"
                  value={lastName}
                  onChangeText={setLastName}
                />
              </View>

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
                    placeholder="Create a password"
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

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Confirm Password</Text>

                <View style={styles.passwordContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Confirm your password"
                    placeholderTextColor="#A0A0A0"
                    secureTextEntry={!showConfirmPassword}
                    autoCapitalize="none"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                  />

                  <TouchableOpacity
                    onPress={() =>
                      setShowConfirmPassword(!showConfirmPassword)
                    }
                  >
                    <Text style={styles.showPassword}>
                      {showConfirmPassword ? 'Hide' : 'Show'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity style={styles.registerButton}
              onPress={handleRegister}
              disabled={loading}
              >
                <Text style={styles.registerButtonText}>
                  {loading ? 'Creating Account...' : 'Create Account'}
                </Text>
              </TouchableOpacity>

            </View>

            <View style={styles.loginContainer}>
              <Text style={styles.loginText}>
                Already have an account?
              </Text>

              <TouchableOpacity
                onPress={() => router.push('/(auth)/login')}
              >
                <Text style={styles.loginLink}> Login</Text>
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
    paddingVertical: 30,
  },

  header: {
    alignItems: 'center',
    marginBottom: 35,
  },

  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  logoMemo: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#252525',
  },

  logoTrail: {
    fontSize: 36,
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
    marginBottom: 25,
  },

  welcomeBadge: {
    backgroundColor: '#FFF6D8',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginBottom: 14,
  },

  badgeText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#C28B00',
    letterSpacing: 1,
  },

  welcomeTitle: {
    fontSize: 30,
    fontWeight: 'bold',
    color: '#252525',
  },

  description: {
    fontSize: 14,
    color: '#777777',
    marginTop: 8,
    lineHeight: 21,
  },

  form: {
    width: '100%',
  },

  inputContainer: {
    marginBottom: 17,
  },

  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#252525',
    marginBottom: 9,
  },

  input: {
    height: 54,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 13,
    paddingHorizontal: 17,
    fontSize: 14,
    color: '#252525',
    backgroundColor: '#FFFFFF',
  },

  passwordContainer: {
    height: 54,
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

  registerButton: {
    height: 55,
    backgroundColor: '#FFD43B',
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },

  registerButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#252525',
  },

  loginContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 25,
  },

  loginText: {
    fontSize: 13,
    color: '#777777',
  },

  loginLink: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#D9A500',
  },

  footer: {
    fontSize: 12,
    color: '#AAAAAA',
    textAlign: 'center',
    marginTop: 30,
  },
});