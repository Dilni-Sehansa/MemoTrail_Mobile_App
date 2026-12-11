
import { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  TextInput,
  Modal,
  Image,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  User,
  Mail,
  LogOut,
  Camera,
  Lock,
  ChevronRight,
  X,
  Save,
  Eye,
  EyeOff,
} from 'lucide-react-native';
import {
  onAuthStateChanged,
  signOut,
  User as FirebaseUser,
  updateProfile,
  verifyBeforeUpdateEmail,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
} from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { auth } from '../../service/firebase';

type EditType = 'name' | 'email' | 'password' | null;

export default function Profile() {
  const router = useRouter();

  const [user, setUser] = useState<FirebaseUser | null>(auth.currentUser);
  const [loading, setLoading] = useState(false);
  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);

  const [editType, setEditType] = useState<EditType>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);

      if (currentUser) {
        setName(currentUser.displayName || '');
        setEmail(currentUser.email || '');

        const savedPhoto = await AsyncStorage.getItem(
          `profilePhoto_${currentUser.uid}`
        );

        setProfilePhoto(savedPhoto);
      } else {
        setProfilePhoto(null);
      }
    });

    return unsubscribe;
  }, []);

  const changeProfilePhoto = async () => {
    if (!user) return;

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Permission Required',
          'Please allow gallery access to select a profile picture.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (!result.canceled && result.assets.length > 0) {
        const selectedPhoto = result.assets[0].uri;
        const fileName = `profile-${user.uid}.jpg`;
        const destination = FileSystem.documentDirectory + fileName;

        const existingFile = await FileSystem.getInfoAsync(destination);

        if (existingFile.exists) {
          await FileSystem.deleteAsync(destination, {
            idempotent: true,
          });
        }

        await FileSystem.copyAsync({
          from: selectedPhoto,
          to: destination,
        });

        await AsyncStorage.setItem(
          `profilePhoto_${user.uid}`,
          destination
        );

        setProfilePhoto(destination);

        Alert.alert(
          'Success',
          'Profile picture updated successfully.'
        );
      }
    } catch (error) {
      Alert.alert('Error', 'Unable to update profile picture.');
    }
  };

  const openEditModal = (type: EditType) => {
    setEditType(type);
    setName(user?.displayName || '');
    setEmail(user?.email || '');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');

    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
  };

  const closeEditModal = () => {
    setEditType(null);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');

    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
  };

  const saveChanges = async () => {
    if (!user || !editType) return;

    try {
      setLoading(true);

      if (editType === 'name') {
        if (!name.trim()) {
          Alert.alert('Required', 'Please enter your name.');
          return;
        }

        await updateProfile(user, {
          displayName: name.trim(),
        });

        setUser(auth.currentUser);

        Alert.alert('Success', 'Your name has been updated.');
      }

      if (editType === 'email') {
        if (!email.trim()) {
          Alert.alert('Required', 'Please enter your new email address.');
          return;
        }

        if (!currentPassword) {
          Alert.alert('Required', 'Please enter your current password.');
          return;
        }

        if (email.trim().toLowerCase() === user.email?.toLowerCase()) {
          Alert.alert('Same Email', 'Please enter a different email address.');
          return;
        }

        const credential = EmailAuthProvider.credential(
          user.email || '',
          currentPassword
        );

        await reauthenticateWithCredential(user, credential);
        await verifyBeforeUpdateEmail(user, email.trim());

        Alert.alert(
          'Verification Email Sent',
          'A verification link has been sent to your new email address. Please open that email and verify it. Your email address will change after verification.'
        );
      }

      if (editType === 'password') {
        if (!currentPassword || !newPassword || !confirmPassword) {
          Alert.alert('Required', 'Please fill in all password fields.');
          return;
        }

        if (newPassword.length < 6) {
          Alert.alert(
            'Invalid Password',
            'New password must contain at least 6 characters.'
          );
          return;
        }

        if (newPassword !== confirmPassword) {
          Alert.alert('Password Mismatch', 'New passwords do not match.');
          return;
        }

        const credential = EmailAuthProvider.credential(
          user.email || '',
          currentPassword
        );

        await reauthenticateWithCredential(user, credential);
        await updatePassword(user, newPassword);

        Alert.alert('Success', 'Your password has been changed.');
      }

      closeEditModal();
    } catch (error: any) {
      console.log('Firebase Error:', error.code, error.message);

      if (
        error.code === 'auth/wrong-password' ||
        error.code === 'auth/invalid-credential'
      ) {
        Alert.alert('Error', 'Your current password is incorrect.');
      } else if (error.code === 'auth/email-already-in-use') {
        Alert.alert('Error', 'This email address is already in use.');
      } else if (error.code === 'auth/invalid-email') {
        Alert.alert('Error', 'Please enter a valid email address.');
      } else if (error.code === 'auth/requires-recent-login') {
        Alert.alert(
          'Login Required',
          'Please logout and login again before changing this information.'
        );
      } else if (error.code === 'auth/operation-not-allowed') {
        Alert.alert(
          'Email Change Unavailable',
          'Email change is currently not allowed for this Firebase project.'
        );
      } else {
        Alert.alert(
          'Error',
          'Unable to update your account. Please try again.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true);
              await signOut(auth);
              router.replace('/(auth)/login');
            } catch (error) {
              Alert.alert('Error', 'Unable to logout. Please try again.');
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const userName = user?.displayName || 'MemoTrail User';
  const userEmail = user?.email || 'No email available';
  const userInitial = userName.charAt(0).toUpperCase();

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>My Profile</Text>
          <Text style={styles.headerSubtitle}>
            Manage your account details
          </Text>
        </View>

        <View style={styles.profileCard}>
          <TouchableOpacity
            style={styles.profileImageContainer}
            onPress={changeProfilePhoto}
            disabled={loading}
          >
            {profilePhoto ? (
              <Image
                source={{ uri: profilePhoto }}
                style={styles.profileImage}
              />
            ) : (
              <View style={styles.profileImage}>
                <Text style={styles.profileInitial}>{userInitial}</Text>
              </View>
            )}

            <View style={styles.cameraButton}>
              <Camera size={17} color="#252525" />
            </View>
          </TouchableOpacity>

          <Text style={styles.userName}>{userName}</Text>
          <Text style={styles.userEmail}>{userEmail}</Text>
          <Text style={styles.profileLabel}>MemoTrail Member</Text>
        </View>

        <View style={styles.detailsCard}>
          <Text style={styles.sectionTitle}>Account Settings</Text>

          <TouchableOpacity
            style={styles.settingRow}
            onPress={() => openEditModal('name')}
          >
            <View style={styles.iconContainer}>
              <User size={21} color="#E9A817" />
            </View>

            <View style={styles.settingTextContainer}>
              <Text style={styles.settingTitle}>Edit Name</Text>
              <Text style={styles.settingSubtitle}>
                Change your display name
              </Text>
            </View>

            <ChevronRight size={20} color="#999999" />
          </TouchableOpacity>

          <View style={styles.detailDivider} />

          <TouchableOpacity
            style={styles.settingRow}
            onPress={() => openEditModal('email')}
          >
            <View style={styles.iconContainer}>
              <Mail size={21} color="#E9A817" />
            </View>

            <View style={styles.settingTextContainer}>
              <Text style={styles.settingTitle}>Change Email</Text>
              <Text style={styles.settingSubtitle}>
                Update your email address
              </Text>
            </View>

            <ChevronRight size={20} color="#999999" />
          </TouchableOpacity>

          <View style={styles.detailDivider} />

          <TouchableOpacity
            style={styles.settingRow}
            onPress={() => openEditModal('password')}
          >
            <View style={styles.iconContainer}>
              <Lock size={21} color="#E9A817" />
            </View>

            <View style={styles.settingTextContainer}>
              <Text style={styles.settingTitle}>Change Password</Text>
              <Text style={styles.settingSubtitle}>
                Update your password
              </Text>
            </View>

            <ChevronRight size={20} color="#999999" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#252525" />
          ) : (
            <>
              <LogOut size={20} color="#252525" />
              <Text style={styles.logoutText}>Logout</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>

      <Modal
        visible={editType !== null}
        transparent
        animationType="slide"
        onRequestClose={closeEditModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editType === 'name'
                  ? 'Edit Name'
                  : editType === 'email'
                  ? 'Change Email'
                  : 'Change Password'}
              </Text>

              <TouchableOpacity onPress={closeEditModal}>
                <X size={24} color="#252525" />
              </TouchableOpacity>
            </View>

            {editType === 'name' && (
              <>
                <Text style={styles.inputLabel}>Full Name</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter your name"
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                />
              </>
            )}

            {editType === 'email' && (
              <>
                <Text style={styles.inputLabel}>New Email Address</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter new email"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />

                <Text style={styles.inputLabel}>Current Password</Text>
                <View style={styles.passwordInputContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Enter current password"
                    value={currentPassword}
                    onChangeText={setCurrentPassword}
                    secureTextEntry={!showCurrentPassword}
                  />

                  <TouchableOpacity
                    style={styles.eyeButton}
                    onPress={() =>
                      setShowCurrentPassword(!showCurrentPassword)
                    }
                  >
                    {showCurrentPassword ? (
                      <EyeOff size={21} color="#777777" />
                    ) : (
                      <Eye size={21} color="#777777" />
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}

            {editType === 'password' && (
              <>
                <Text style={styles.inputLabel}>Current Password</Text>
                <View style={styles.passwordInputContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Enter current password"
                    value={currentPassword}
                    onChangeText={setCurrentPassword}
                    secureTextEntry={!showCurrentPassword}
                  />

                  <TouchableOpacity
                    style={styles.eyeButton}
                    onPress={() =>
                      setShowCurrentPassword(!showCurrentPassword)
                    }
                  >
                    {showCurrentPassword ? (
                      <EyeOff size={21} color="#777777" />
                    ) : (
                      <Eye size={21} color="#777777" />
                    )}
                  </TouchableOpacity>
                </View>

                <Text style={styles.inputLabel}>New Password</Text>
                <View style={styles.passwordInputContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Enter new password"
                    value={newPassword}
                    onChangeText={setNewPassword}
                    secureTextEntry={!showNewPassword}
                  />

                  <TouchableOpacity
                    style={styles.eyeButton}
                    onPress={() => setShowNewPassword(!showNewPassword)}
                  >
                    {showNewPassword ? (
                      <EyeOff size={21} color="#777777" />
                    ) : (
                      <Eye size={21} color="#777777" />
                    )}
                  </TouchableOpacity>
                </View>

                <Text style={styles.inputLabel}>Confirm New Password</Text>
                <View style={styles.passwordInputContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Confirm new password"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry={!showConfirmPassword}
                  />

                  <TouchableOpacity
                    style={styles.eyeButton}
                    onPress={() =>
                      setShowConfirmPassword(!showConfirmPassword)
                    }
                  >
                    {showConfirmPassword ? (
                      <EyeOff size={21} color="#777777" />
                    ) : (
                      <Eye size={21} color="#777777" />
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}

            <TouchableOpacity
              style={styles.saveButton}
              onPress={saveChanges}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#252525" />
              ) : (
                <>
                  <Save size={19} color="#252525" />
                  <Text style={styles.saveButtonText}>Save Changes</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={closeEditModal}
              disabled={loading}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
  },

  header: {
    marginTop: 15,
    marginBottom: 25,
  },

  headerTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#252525',
  },

  headerSubtitle: {
    fontSize: 14,
    color: '#888888',
    marginTop: 5,
  },

  profileCard: {
    backgroundColor: '#FFF9E6',
    borderRadius: 18,
    padding: 25,
    alignItems: 'center',
    marginBottom: 25,
  },

  profileImageContainer: {
    position: 'relative',
    marginBottom: 15,
  },

  profileImage: {
    width: 95,
    height: 95,
    borderRadius: 48,
    backgroundColor: '#FFD84D',
    justifyContent: 'center',
    alignItems: 'center',
  },

  profileInitial: {
    fontSize: 38,
    fontWeight: 'bold',
    color: '#252525',
  },

  cameraButton: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFD84D',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },

  userName: {
    fontSize: 21,
    fontWeight: 'bold',
    color: '#252525',
  },

  userEmail: {
    fontSize: 13,
    color: '#777777',
    marginTop: 5,
  },

  profileLabel: {
    fontSize: 12,
    color: '#B28A16',
    marginTop: 8,
    fontWeight: '600',
  },

  detailsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    padding: 18,
    borderWidth: 1,
    borderColor: '#EEEEEE',
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#252525',
    marginBottom: 18,
  },

  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },

  iconContainer: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: '#FFF6D8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 13,
  },

  settingTextContainer: {
    flex: 1,
  },

  settingTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#252525',
  },

  settingSubtitle: {
    fontSize: 12,
    color: '#888888',
    marginTop: 4,
  },

  detailDivider: {
    height: 1,
    backgroundColor: '#EEEEEE',
    marginVertical: 13,
  },

  logoutButton: {
    backgroundColor: '#FFD84D',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 25,
    marginBottom: 25,
  },

  logoutText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#252525',
    marginLeft: 10,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },

  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 22,
  },

  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 22,
  },

  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#252525',
  },

  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#444444',
    marginBottom: 8,
    marginTop: 10,
  },

  input: {
    borderWidth: 1,
    borderColor: '#DDDDDD',
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 12,
    fontSize: 14,
    color: '#252525',
  },

  passwordInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DDDDDD',
    borderRadius: 10,
    paddingHorizontal: 13,
  },

  passwordInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 14,
    color: '#252525',
  },

  eyeButton: {
    padding: 5,
    marginLeft: 5,
  },

  saveButton: {
    backgroundColor: '#FFD84D',
    borderRadius: 10,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 22,
  },

  saveButtonText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#252525',
    marginLeft: 8,
  },

  cancelButton: {
    padding: 13,
    alignItems: 'center',
    marginTop: 5,
  },

  cancelButtonText: {
    fontSize: 14,
    color: '#777777',
    fontWeight: '600',
  },
});
