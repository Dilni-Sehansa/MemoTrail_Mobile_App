
import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image as RNImage,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Modal,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import {
  Camera,
  Images,
  MapPin,
  CalendarDays,
  Clock,
  X,
  ArrowLeft,
  Search,
  Check,
  Navigation,
} from 'lucide-react-native';

import { WebView } from 'react-native-webview';

import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as FileSystem from 'expo-file-system/legacy';

import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../../service/firebase';

type MemoryPhoto = {
  uri: string;
  capturedAt: string;
  fileName?: string | null;
};

type Coordinates = {
  latitude: number;
  longitude: number;
};

const createMapHTML = (latitude: number, longitude: number) => `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
  <link
    rel="stylesheet"
    href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
  />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>

  <style>
    html, body, #map {
      width: 100%;
      height: 100%;
      margin: 0;
      padding: 0;
    }

    .leaflet-container {
      font-family: Arial, sans-serif;
    }
  </style>
</head>

<body>
  <div id="map"></div>

  <script>
    const map = L.map('map').setView(
      [${latitude}, ${longitude}],
      15
    );

    L.tileLayer(
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors'
      }
    ).addTo(map);

    const marker = L.marker(
      [${latitude}, ${longitude}],
      { draggable: true }
    ).addTo(map);

    function sendLocation(lat, lng) {
      window.ReactNativeWebView.postMessage(
        JSON.stringify({
          latitude: lat,
          longitude: lng
        })
      );
    }

    sendLocation(${latitude}, ${longitude});

    map.on('click', function(event) {
      marker.setLatLng(event.latlng);

      sendLocation(
        event.latlng.lat,
        event.latlng.lng
      );
    });

    marker.on('dragend', function(event) {
      const position = event.target.getLatLng();

      sendLocation(
        position.lat,
        position.lng
      );
    });
  </script>
</body>
</html>
`;

export default function AddMemory() {
  const router = useRouter();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const [date, setDate] = useState(
    new Date().toISOString().split('T')[0]
  );

  const [location, setLocation] = useState('');
  const [photos, setPhotos] = useState<MemoryPhoto[]>([]);

  const [locationCoordinates, setLocationCoordinates] =
    useState<Coordinates | null>(null);

  const [selectedMapCoordinates, setSelectedMapCoordinates] =
    useState<Coordinates>({
      latitude: 7.8731,
      longitude: 80.7718,
    });

  const [mapVisible, setMapVisible] = useState(false);
  const [mapLoading, setMapLoading] = useState(false);

  const [loadingLocation, setLoadingLocation] = useState(false);
  const [searchingLocation, setSearchingLocation] = useState(false);
  const [savingMemory, setSavingMemory] = useState(false);

  const getCapturedTime = (asset: ImagePicker.ImagePickerAsset) => {
    const exif = (asset as any).exif;

    if (exif?.DateTimeOriginal) {
      return String(exif.DateTimeOriginal);
    }

    return new Date().toLocaleString();
  };

  const takePhoto = async () => {
    try {
      const permission =
        await ImagePicker.requestCameraPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Camera Permission',
          'Please allow camera access to take photos.'
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 1,
        exif: true,
      });

      if (!result.canceled && result.assets.length > 0) {
        const asset = result.assets[0];

        setPhotos((previousPhotos) => [
          ...previousPhotos,
          {
            uri: asset.uri,
            capturedAt: getCapturedTime(asset),
            fileName: asset.fileName,
          },
        ]);
      }
    } catch (error) {
      Alert.alert('Error', 'Unable to open camera.');
    }
  };

  const choosePhotos = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Gallery Permission',
          'Please allow gallery access to select photos.'
        );
        return;
      }

      const result =
        await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsMultipleSelection: true,
          quality: 1,
          exif: true,
        });

      if (!result.canceled) {
        const selectedPhotos = result.assets.map((asset) => ({
          uri: asset.uri,
          capturedAt: getCapturedTime(asset),
          fileName: asset.fileName,
        }));

        setPhotos((previousPhotos) => [
          ...previousPhotos,
          ...selectedPhotos,
        ]);
      }
    } catch (error) {
      Alert.alert('Error', 'Unable to open phone gallery.');
    }
  };

  const getLocationName = async (
    coordinates: Coordinates
  ) => {
    try {
      const addresses = await Location.reverseGeocodeAsync({
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
      });

      if (addresses.length > 0) {
        const address = addresses[0];

        return [
          address.name,
          address.street,
          address.city,
          address.region,
          address.country,
        ]
          .filter(Boolean)
          .filter((item, index, array) => array.indexOf(item) === index)
          .join(', ');
      }
    } catch (error) {
      console.log('Reverse Geocode Error:', error);
    }

    return '';
  };

  const getCurrentLocation = async () => {
    try {
      setLoadingLocation(true);

      const permission =
        await Location.requestForegroundPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Location Permission',
          'Please allow location access to get your current location.'
        );
        return;
      }

      const currentLocation =
        await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });

      const coordinates = {
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
      };

      setLocationCoordinates(coordinates);

      const locationName = await getLocationName(coordinates);

      if (locationName) {
        setLocation(locationName);
      } else {
        setLocation(
          `${coordinates.latitude.toFixed(6)}, ${coordinates.longitude.toFixed(6)}`
        );
      }
    } catch (error) {
      Alert.alert('Error', 'Unable to get current location.');
    } finally {
      setLoadingLocation(false);
    }
  };

  const searchLocationOnMap = async () => {
    if (!location.trim()) {
      Alert.alert(
        'Enter Location',
        'Please type a place name before searching.'
      );
      return;
    }

    try {
      setSearchingLocation(true);

      const permission =
        await Location.requestForegroundPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Location Permission',
          'Please allow location access to search for a place.'
        );
        return;
      }

      const results = await Location.geocodeAsync(location.trim());

      if (results.length === 0) {
        Alert.alert(
          'Location Not Found',
          'Could not find this place. Try another place name or select it on the map.'
        );
        return;
      }

      const coordinates = {
        latitude: results[0].latitude,
        longitude: results[0].longitude,
      };

      setLocationCoordinates(coordinates);
      setSelectedMapCoordinates(coordinates);
      setMapVisible(true);
    } catch (error) {
      Alert.alert(
        'Search Error',
        'Unable to search for this location. Please try again.'
      );
    } finally {
      setSearchingLocation(false);
    }
  };

  const openLocationMap = () => {
    const coordinates = locationCoordinates || {
      latitude: 7.8731,
      longitude: 80.7718,
    };

    setSelectedMapCoordinates(coordinates);
    setMapVisible(true);
  };

  const handleMapMessage = (event: any) => {
    try {
      const coordinates = JSON.parse(event.nativeEvent.data);

      setSelectedMapCoordinates({
        latitude: Number(coordinates.latitude),
        longitude: Number(coordinates.longitude),
      });
    } catch (error) {
      console.log('Map Selection Error:', error);
    }
  };

  const confirmMapLocation = async () => {
    try {
      setMapLoading(true);

      setLocationCoordinates(selectedMapCoordinates);

      const locationName = await getLocationName(
        selectedMapCoordinates
      );

      if (locationName) {
        setLocation(locationName);
      } else {
        setLocation(
          `${selectedMapCoordinates.latitude.toFixed(6)}, ${selectedMapCoordinates.longitude.toFixed(6)}`
        );
      }

      setMapVisible(false);
    } catch (error) {
      Alert.alert('Error', 'Unable to select this location.');
    } finally {
      setMapLoading(false);
    }
  };

  const removePhoto = (index: number) => {
    setPhotos((previousPhotos) =>
      previousPhotos.filter((_, photoIndex) => photoIndex !== index)
    );
  };

  const savePhotosLocally = async () => {
    if (!FileSystem.documentDirectory) {
      throw new Error('Phone storage is unavailable.');
    }

    const memoriesDirectory =
      FileSystem.documentDirectory + 'memories/';

    const directoryInfo =
      await FileSystem.getInfoAsync(memoriesDirectory);

    if (!directoryInfo.exists) {
      await FileSystem.makeDirectoryAsync(memoriesDirectory, {
        intermediates: true,
      });
    }

    const savedPhotos: MemoryPhoto[] = [];

    for (let index = 0; index < photos.length; index++) {
      const photo = photos[index];

      const originalName =
        photo.fileName?.split('/').pop() || 'photo.jpg';

      const safeName = originalName.replace(
        /[^a-zA-Z0-9._-]/g,
        '_'
      );

      const destination =
        `${memoriesDirectory}${Date.now()}-${index}-${safeName}`;

      await FileSystem.copyAsync({
        from: photo.uri,
        to: destination,
      });

      savedPhotos.push({
        uri: destination,
        capturedAt: photo.capturedAt,
      });
    }

    return savedPhotos;
  };

  const saveMemory = async () => {
    if (!title.trim()) {
      Alert.alert('Required Field', 'Please enter a memory title.');
      return;
    }

    if (!date.trim()) {
      Alert.alert('Required Field', 'Please enter a memory date.');
      return;
    }

    if (photos.length === 0) {
      Alert.alert('Add Photos', 'Please take or select at least one photo.');
      return;
    }

    const currentUser = auth.currentUser;

    if (!currentUser) {
      Alert.alert(
        'Login Required',
        'Please login to save your memory.'
      );
      return;
    }

    try {
      setSavingMemory(true);

      const savedPhotos = await savePhotosLocally();

      await addDoc(
        collection(db, 'users', currentUser.uid, 'memories'),
        {
          title: title.trim(),
          description: description.trim(),
          date: date.trim(),
          location: location.trim(),
          locationCoordinates: locationCoordinates,
          photos: savedPhotos,
          createdAt: serverTimestamp(),
        }
      );

      Alert.alert(
        'Memory Saved',
        'Your memory has been saved successfully!',
        [
          {
            text: 'OK',
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error) {
      console.error('Save Memory Error:', error);

      Alert.alert(
        'Save Failed',
        'Unable to save your memory. Please check your internet connection and try again.'
      );
    } finally {
      setSavingMemory(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.container}
        >
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.back()}
            >
              <ArrowLeft size={22} color="#252525" />
            </TouchableOpacity>

            <View style={styles.headerText}>
              <Text style={styles.title}>Add New Memory</Text>
              <Text style={styles.subtitle}>
                Capture your beautiful travel moments.
              </Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Memory Photos</Text>

          <View style={styles.photoButtons}>
            <TouchableOpacity
              style={styles.photoButton}
              onPress={takePhoto}
            >
              <Camera size={25} color="#F5B900" />
              <Text style={styles.photoButtonText}>Take Photo</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.photoButton}
              onPress={choosePhotos}
            >
              <Images size={25} color="#F5B900" />
              <Text style={styles.photoButtonText}>Choose Gallery</Text>
            </TouchableOpacity>
          </View>

          {photos.length > 0 && (
            <View style={styles.previewSection}>
              <Text style={styles.previewTitle}>
                Selected Photos ({photos.length})
              </Text>

              <View style={styles.photoGrid}>
                {photos.map((photo, index) => (
                  <View key={`${photo.uri}-${index}`} style={styles.photoItem}>
                    <RNImage
                      source={{ uri: photo.uri }}
                      style={styles.previewImage}
                    />

                    <TouchableOpacity
                      style={styles.removeButton}
                      onPress={() => removePhoto(index)}
                    >
                      <X size={16} color="#FFFFFF" />
                    </TouchableOpacity>

                    <View style={styles.photoTime}>
                      <Clock size={12} color="#FFFFFF" />
                      <Text style={styles.photoTimeText}>
                        {photo.capturedAt}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}

          <Text style={styles.sectionTitle}>Memory Details</Text>

          <Text style={styles.inputLabel}>Memory Title *</Text>

          <TextInput
            style={styles.input}
            placeholder="Enter your memory title"
            placeholderTextColor="#999999"
            value={title}
            onChangeText={setTitle}
            returnKeyType="next"
          />

          <Text style={styles.inputLabel}>Description</Text>

          <TextInput
            style={[styles.input, styles.descriptionInput]}
            placeholder="Write about your beautiful journey..."
            placeholderTextColor="#999999"
            value={description}
            onChangeText={setDescription}
            multiline
            textAlignVertical="top"
          />

          <Text style={styles.inputLabel}>Travel Date *</Text>

          <View style={styles.iconInput}>
            <CalendarDays size={20} color="#F5B900" />

            <TextInput
              style={styles.iconTextInput}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#999999"
              value={date}
              onChangeText={setDate}
            />
          </View>

          <Text style={styles.inputLabel}>Location</Text>

          <View style={styles.iconInput}>
            <MapPin size={20} color="#F5B900" />

            <TextInput
              style={styles.iconTextInput}
              placeholder="Type a location name"
              placeholderTextColor="#999999"
              value={location}
              onChangeText={(value) => {
                setLocation(value);
                setLocationCoordinates(null);
              }}
              returnKeyType="done"
            />
          </View>

          <TouchableOpacity
            style={styles.searchLocationButton}
            onPress={searchLocationOnMap}
            disabled={searchingLocation}
          >
            {searchingLocation ? (
              <ActivityIndicator color="#252525" />
            ) : (
              <>
                <Search size={17} color="#252525" />
                <Text style={styles.locationButtonText}>
                  Find Typed Location on Map
                </Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.locationButton}
            onPress={getCurrentLocation}
            disabled={loadingLocation}
          >
            {loadingLocation ? (
              <ActivityIndicator color="#252525" />
            ) : (
              <>
                <Navigation size={17} color="#252525" />
                <Text style={styles.locationButtonText}>
                  Use Current Location
                </Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.mapButton}
            onPress={openLocationMap}
          >
            <MapPin size={17} color="#252525" />
            <Text style={styles.locationButtonText}>
              Select Location on Map
            </Text>
          </TouchableOpacity>

          {locationCoordinates && (
            <Text style={styles.coordinatesText}>
              Selected coordinates: {locationCoordinates.latitude.toFixed(6)}, {locationCoordinates.longitude.toFixed(6)}
            </Text>
          )}

          <TouchableOpacity
            style={styles.saveButton}
            onPress={saveMemory}
            disabled={savingMemory}
          >
            {savingMemory ? (
              <ActivityIndicator color="#252525" />
            ) : (
              <Text style={styles.saveButtonText}>Save Memory</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={mapVisible}
        animationType="slide"
        onRequestClose={() => setMapVisible(false)}
      >
        <SafeAreaView style={styles.mapModal}>
          <View style={styles.mapHeader}>
            <TouchableOpacity
              style={styles.mapCloseButton}
              onPress={() => setMapVisible(false)}
            >
              <ArrowLeft size={22} color="#252525" />
            </TouchableOpacity>

            <View style={styles.mapHeaderText}>
              <Text style={styles.mapTitle}>Select Location</Text>
              <Text style={styles.mapSubtitle}>
                Tap the map or move the pin.
              </Text>
            </View>
          </View>

          <View style={styles.mapContainer}>
            <WebView
              key={`${selectedMapCoordinates.latitude}-${selectedMapCoordinates.longitude}`}
              originWhitelist={['*']}
              source={{
                html: createMapHTML(
                  selectedMapCoordinates.latitude,
                  selectedMapCoordinates.longitude
                ),
              }}
              onMessage={handleMapMessage}
              javaScriptEnabled
              domStorageEnabled
              onLoadStart={() => setMapLoading(true)}
              onLoadEnd={() => setMapLoading(false)}
            />

            {mapLoading && (
              <View style={styles.mapLoading}>
                <ActivityIndicator size="large" color="#F5B900" />
                <Text style={styles.mapLoadingText}>
                  Loading map...
                </Text>
              </View>
            )}
          </View>

          <View style={styles.mapBottom}>
            <Text style={styles.mapCoordinates}>
              Latitude: {selectedMapCoordinates.latitude.toFixed(6)}
            </Text>

            <Text style={styles.mapCoordinates}>
              Longitude: {selectedMapCoordinates.longitude.toFixed(6)}
            </Text>

            <Text style={styles.mapHint}>
              Move the pin to the exact place you visited.
            </Text>

            <TouchableOpacity
              style={styles.confirmLocationButton}
              onPress={confirmMapLocation}
              disabled={mapLoading}
            >
              {mapLoading ? (
                <ActivityIndicator color="#252525" />
              ) : (
                <>
                  <Check size={19} color="#252525" />
                  <Text style={styles.saveButtonText}>
                    Confirm Location
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  container: {
    padding: 20,
    paddingBottom: 60,
    flexGrow: 1,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 28,
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#FFF9E8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 13,
  },

  headerText: {
    flex: 1,
  },

  title: {
    fontSize: 23,
    fontWeight: 'bold',
    color: '#252525',
  },

  subtitle: {
    fontSize: 12,
    color: '#888888',
    marginTop: 5,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#252525',
    marginBottom: 15,
    marginTop: 10,
  },

  photoButtons: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },

  photoButton: {
    flex: 1,
    height: 105,
    backgroundColor: '#FFF9E8',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FFE7A0',
  },

  photoButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#252525',
    marginTop: 10,
  },

  previewSection: {
    marginBottom: 20,
  },

  previewTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#252525',
    marginBottom: 12,
  },

  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },

  photoItem: {
    width: '47%',
    height: 145,
    borderRadius: 13,
    overflow: 'hidden',
    position: 'relative',
  },

  previewImage: {
    width: '100%',
    height: '100%',
  },

  removeButton: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 27,
    height: 27,
    borderRadius: 14,
    backgroundColor: '#252525',
    justifyContent: 'center',
    alignItems: 'center',
  },

  photoTime: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.65)',
    padding: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },

  photoTimeText: {
    fontSize: 9,
    color: '#FFFFFF',
    flex: 1,
  },

  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333333',
    marginBottom: 9,
    marginTop: 15,
  },

  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: '#EEEEEE',
    borderRadius: 13,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 14,
    color: '#252525',
    backgroundColor: '#FAFAFA',
  },

  descriptionInput: {
    height: 110,
    paddingTop: 14,
  },

  iconInput: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    borderWidth: 1,
    borderColor: '#EEEEEE',
    borderRadius: 13,
    paddingHorizontal: 14,
    backgroundColor: '#FAFAFA',
  },

  iconTextInput: {
    flex: 1,
    marginLeft: 10,
    paddingVertical: 10,
    fontSize: 14,
    color: '#252525',
  },

  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#FFF3CC',
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 11,
    marginTop: 12,
  },

  searchLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#FFF9E8',
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 11,
    marginTop: 12,
  },

  mapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#FFE7A0',
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 11,
    marginTop: 12,
  },

  locationButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#252525',
    marginLeft: 7,
  },

  coordinatesText: {
    fontSize: 11,
    color: '#777777',
    marginTop: 10,
  },

  saveButton: {
    height: 52,
    backgroundColor: '#FFD84D',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 30,
  },

  saveButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#252525',
    marginLeft: 7,
  },

  mapModal: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  mapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#FFFFFF',
  },

  mapCloseButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#FFF9E8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },

  mapHeaderText: {
    flex: 1,
  },

  mapTitle: {
    fontSize: 19,
    fontWeight: 'bold',
    color: '#252525',
  },

  mapSubtitle: {
    fontSize: 12,
    color: '#888888',
    marginTop: 4,
  },

  mapContainer: {
    flex: 1,
    overflow: 'hidden',
  },

  mapLoading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  mapLoadingText: {
    fontSize: 13,
    color: '#252525',
    marginTop: 10,
  },

  mapBottom: {
    padding: 18,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },

  mapCoordinates: {
    fontSize: 12,
    color: '#555555',
    marginBottom: 4,
  },

  mapHint: {
    fontSize: 12,
    color: '#888888',
    marginTop: 7,
    marginBottom: 12,
  },

  confirmLocationButton: {
    height: 50,
    backgroundColor: '#FFD84D',
    borderRadius: 13,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
