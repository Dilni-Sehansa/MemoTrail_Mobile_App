import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Camera, Users } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { auth } from '../../service/firebase';

export default function Home() {
  const router = useRouter();

  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);

useFocusEffect(
  useCallback(() => {
    let isActive = true;

    const loadProfilePhoto = async () => {
      try {
        const currentUser = auth.currentUser;

        if (currentUser) {
          const savedPhoto = await AsyncStorage.getItem(
            `profilePhoto_${currentUser.uid}`
          );

          if (isActive) {
            setProfilePhoto(savedPhoto);
          }
        }
      } catch (error) {
        console.log('Error loading profile picture:', error);
      }
    };

    loadProfilePhoto();

    return () => {
      isActive = false;
    };
  }, [])
);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContainer}
      >
        <View style={styles.container}>
          <View style={styles.header}>
            <View>
              <View style={styles.logoContainer}>
                <Text style={styles.logoMemo}>Memo</Text>
                <Text style={styles.logoTrail}>Trail</Text>
              </View>

              <Text style={styles.tagline}>
                Every Journey Leaves a Memory.
              </Text>
            </View>

            <TouchableOpacity
              style={styles.profileButton}
              onPress={() => router.push('/(dashboard)/profile')}
            >
              
                {profilePhoto ? (
                    <Image
                    source={{ uri: profilePhoto }}
                    style={styles.profileImage}
                    />
                    ) : (
                    <Text style={styles.profileIcon}>👤</Text>
                    )}
            </TouchableOpacity>
          </View>

          <View style={styles.welcomeSection}>
            <Text style={styles.welcomeText}>Welcome Back!</Text>

            <Text style={styles.welcomeTitle}>
              Your Journey{'\n'}Starts Here.
            </Text>

            <Text style={styles.description}>
              Keep your special moments and beautiful journeys
              together in one place.
            </Text>
          </View>

          <Image
            source={require('../../assets/images/homePic.png')}
            style={styles.heroImage}
            resizeMode="cover"
          />

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              Explore MemoTrail
            </Text>

            <Text style={styles.sectionSubtitle}>
              Your memories are waiting for you.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.menuCard}
            onPress={() => router.push('/(dashboard)/memories')}
          >
            <View style={[styles.menuIconContainer, styles.memoryIcon]}>
              <Text style={styles.menuIcon}>
                <Camera size={28} color="#F5B900" />
              </Text>
            </View>

            <View style={styles.menuTextContainer}>
              <Text style={styles.menuTitle}>My Memories</Text>

              <Text style={styles.menuDescription}>
                View your saved memories and special moments.
              </Text>
            </View>

            <Text style={styles.arrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuCard}
            onPress={() => router.push('/(dashboard)/profile')}
          >
            <View style={[
              styles.menuIconContainer,
              styles.profileIconBackground
            ]}>
              <Text style={styles.menuIcon}>
                <Users size={28} color="#F5B900" />
              </Text>
            </View>

            <View style={styles.menuTextContainer}>
              <Text style={styles.menuTitle}>My Profile</Text>

              <Text style={styles.menuDescription}>
                View and manage your personal details.
              </Text>
            </View>

            <Text style={styles.arrow}>›</Text>
          </TouchableOpacity>

          <Text style={styles.footer}>
            Your memories, beautifully preserved.💛
          </Text>

        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({

  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  scrollContainer: {
    flexGrow: 1,
  },

  container: {
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 30,
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 38,
  },

  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  logoMemo: {
    fontSize: 27,
    fontWeight: 'bold',
    color: '#252525',
  },

  logoTrail: {
    fontSize: 27,
    fontWeight: 'bold',
    color: '#F5B900',
  },

  tagline: {
    fontSize: 10,
    color: '#888888',
    marginTop: 4,
  },

  profileButton: {
    width: 43,
    height: 43,
    borderRadius: 22,
    backgroundColor: '#FFF6D8',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },

  profileIcon: {
    fontSize: 21,
  },

  profileImage: {
  width: '100%',
  height: '100%',
  borderRadius: 22,
},

  welcomeSection: {
    marginBottom: 22,
  },

  welcomeText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#C28B00',
    marginBottom: 9,
  },

  welcomeTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#252525',
    lineHeight: 39,
  },

  description: {
    fontSize: 13,
    color: '#777777',
    lineHeight: 21,
    marginTop: 12,
  },

  heroImage: {
    width: '100%',
    height: 155,
    borderRadius: 20,
    marginBottom: 28,
    backgroundColor: '#FFF3CC',
  },

  sectionHeader: {
    marginBottom: 17,
  },

  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#252525',
  },

  sectionSubtitle: {
    fontSize: 12,
    color: '#888888',
    marginTop: 5,
  },

  menuCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EEEEEE',
    borderRadius: 16,
    padding: 15,
    marginBottom: 13,
  },

  menuIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },

  memoryIcon: {
    backgroundColor: '#FFF3CC',
  },

  profileIconBackground: {
    backgroundColor: '#F1F1F1',
  },

  menuIcon: {
    fontSize: 23,
  },

  menuTextContainer: {
    flex: 1,
    marginLeft: 13,
  },

  menuTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#252525',
  },

  menuDescription: {
    fontSize: 11,
    color: '#888888',
    lineHeight: 17,
    marginTop: 5,
  },

  arrow: {
    fontSize: 27,
    color: '#C28B00',
    marginLeft: 8,
  },

  footer: {
    textAlign: 'center',
    fontSize: 11,
    color: '#AAAAAA',
    marginTop: 22,
  },

});
