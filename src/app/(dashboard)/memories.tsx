
import { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Image as RNImage,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Search,
  Plus,
  Image,
  MapPin,
  Pencil,
  Trash2,
  X,
  Save,
  Navigation,
  Check,
  ArrowLeft,
} from 'lucide-react-native';
import { WebView } from 'react-native-webview';
import * as Location from 'expo-location';
import {
  collection,
  onSnapshot,
  query,
  orderBy,
  doc,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import * as FileSystem from 'expo-file-system/legacy';
import { auth, db } from '../../service/firebase';


type MemoryPhoto = {
  uri: string;
  capturedAt: string;
};

type Coordinates = {
  latitude: number;
  longitude: number;
};

type Memory = {
  id: string;
  title: string;
  description: string;
  date: string;
  location: string;
  locationCoordinates: Coordinates | null;
  photos: MemoryPhoto[];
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

export default function Memories() {
  const router = useRouter();

  const [search, setSearch] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('All');

  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingMemory, setEditingMemory] = useState<Memory | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editLocationCoordinates, setEditLocationCoordinates] =
    useState<Coordinates | null>(null);
  const [updatingMemory, setUpdatingMemory] = useState(false);

  const [mapVisible, setMapVisible] = useState(false);
  const [mapLoading, setMapLoading] = useState(false);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [searchingLocation, setSearchingLocation] = useState(false);

  const [selectedMapCoordinates, setSelectedMapCoordinates] =
    useState<Coordinates>({
      latitude: 7.8731,
      longitude: 80.7718,
    });

  const filters = ['All', 'Photos', 'Locations'];

  useEffect(() => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      setLoading(false);
      return;
    }

    const memoriesCollection = collection(
      db,
      'users',
      currentUser.uid,
      'memories'
    );

    const memoriesQuery = query(
      memoriesCollection,
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(
      memoriesQuery,
      (snapshot) => {
        const savedMemories: Memory[] = snapshot.docs.map((document) => {
          const data = document.data();

          return {
            id: document.id,
            title: data.title || '',
            description: data.description || '',
            date: data.date || '',
            location: data.location || '',
            locationCoordinates: data.locationCoordinates || null,
            photos: data.photos || [],
          };
        });

        setMemories(savedMemories);
        setLoading(false);
      },
      (error) => {
        console.error('Load Memories Error:', error);

        Alert.alert(
          'Loading Failed',
          'Unable to load your memories.'
        );

        setLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  const openAddMemory = () => {
    router.push('/(dashboard)/add-memory');
  };

  const openEditMemory = (memory: Memory) => {
    setEditingMemory(memory);
    setEditTitle(memory.title);
    setEditDescription(memory.description);
    setEditDate(memory.date);
    setEditLocation(memory.location);
    setEditLocationCoordinates(memory.locationCoordinates);

    setSelectedMapCoordinates(
      memory.locationCoordinates || {
        latitude: 7.8731,
        longitude: 80.7718,
      }
    );
  };

  const getLocationName = async (coordinates: Coordinates) => {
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

  const searchLocationOnMap = async () => {
    if (!editLocation.trim()) {
      Alert.alert(
        'Enter Location',
        'Please type a place name before searching.'
      );
      return;
    }

    try {
      setSearchingLocation(true);

      const results = await Location.geocodeAsync(editLocation.trim());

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

      setSelectedMapCoordinates(coordinates);
      setMapVisible(true);
    } catch (error) {
      console.error('Search Location Error:', error);

      Alert.alert(
        'Search Error',
        'Unable to search for this location. Please try again.'
      );
    } finally {
      setSearchingLocation(false);
    }
  };

  const openLocationMap = () => {
    const coordinates = editLocationCoordinates || {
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

      const coordinates = selectedMapCoordinates;
      const locationName = await getLocationName(coordinates);

      setEditLocationCoordinates(coordinates);

      if (locationName) {
        setEditLocation(locationName);
      } else {
        setEditLocation(
          `${coordinates.latitude.toFixed(6)}, ${coordinates.longitude.toFixed(6)}`
        );
      }

      setMapVisible(false);
    } catch (error) {
      Alert.alert(
        'Error',
        'Unable to select this location.'
      );
    } finally {
      setMapLoading(false);
    }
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

      const locationName = await getLocationName(coordinates);

      setEditLocationCoordinates(coordinates);

      if (locationName) {
        setEditLocation(locationName);
      } else {
        setEditLocation(
          `${coordinates.latitude.toFixed(6)}, ${coordinates.longitude.toFixed(6)}`
        );
      }
    } catch (error) {
      Alert.alert(
        'Error',
        'Unable to get current location.'
      );
    } finally {
      setLoadingLocation(false);
    }
  };

  const updateMemory = async () => {
    const currentUser = auth.currentUser;

    if (!currentUser || !editingMemory) {
      return;
    }

    if (
      editTitle.trim() === '' ||
      editDate.trim() === ''
    ) {
      Alert.alert(
        'Missing Information',
        'Please enter the memory title and date.'
      );
      return;
    }

    try {
      setUpdatingMemory(true);

      const memoryReference = doc(
        db,
        'users',
        currentUser.uid,
        'memories',
        editingMemory.id
      );

      await updateDoc(memoryReference, {
        title: editTitle.trim(),
        description: editDescription.trim(),
        date: editDate.trim(),
        location: editLocation.trim(),
        locationCoordinates: editLocationCoordinates,
      });

      setEditingMemory(null);

      Alert.alert(
        'Success',
        'Memory updated successfully.'
      );
    } catch (error) {
      console.error('Update Memory Error:', error);

      Alert.alert(
        'Update Failed',
        'Unable to update this memory. Please try again.'
      );
    } finally {
      setUpdatingMemory(false);
    }
  };

  const deleteLocalPhotos = async (photos: MemoryPhoto[]) => {
    const memoriesDirectory =
      `${FileSystem.documentDirectory || ''}memories/`;

    for (const photo of photos) {
      try {
        if (photo.uri.startsWith(memoriesDirectory)) {
          await FileSystem.deleteAsync(photo.uri, {
            idempotent: true,
          });
        }
      } catch (error) {
        console.error('Delete Local Photo Error:', error);
      }
    }
  };

  const deleteMemory = async (memory: Memory) => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      return;
    }

    try {
      const memoryReference = doc(
        db,
        'users',
        currentUser.uid,
        'memories',
        memory.id
      );

      await deleteDoc(memoryReference);

      await deleteLocalPhotos(memory.photos);

      Alert.alert(
        'Deleted',
        'Memory deleted successfully.'
      );
    } catch (error) {
      console.error('Delete Memory Error:', error);

      Alert.alert(
        'Delete Failed',
        'Unable to delete this memory. Please try again.'
      );
    }
  };

  const confirmDeleteMemory = (memory: Memory) => {
    Alert.alert(
      'Delete Memory',
      'Are you sure you want to permanently delete this memory?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void deleteMemory(memory);
          },
        },
      ]
    );
  };

  const filteredMemories = memories.filter((memory) => {
    const searchText = search.toLowerCase();

    const matchesSearch =
      memory.title.toLowerCase().includes(searchText) ||
      memory.description.toLowerCase().includes(searchText) ||
      memory.location.toLowerCase().includes(searchText);

    const matchesFilter =
      selectedFilter === 'All' ||
      (selectedFilter === 'Photos' && memory.photos.length > 0) ||
      (selectedFilter === 'Locations' && memory.location.trim() !== '');

    return matchesSearch && matchesFilter;
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.container}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>My Memories</Text>
            <Text style={styles.subtitle}>
              Keep your beautiful journeys alive.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.addButton}
            onPress={openAddMemory}
          >
            <Plus size={24} color="#252525" />
          </TouchableOpacity>
        </View>

        <View style={styles.countCard}>
          <View style={styles.countIcon}>
            <Image size={25} color="#F5B900" />
          </View>

          <View>
            <Text style={styles.countNumber}>
              {memories.length}
            </Text>

            <Text style={styles.countText}>
              Memories Saved
            </Text>
          </View>
        </View>

        <View style={styles.searchContainer}>
          <Search size={20} color="#999999" />

          <TextInput
            style={styles.searchInput}
            placeholder="Search your memories..."
            placeholderTextColor="#999999"
            value={search}
            onChangeText={setSearch}
          />
        </View>

        <View style={styles.filterContainer}>
          {filters.map((filter) => (
            <TouchableOpacity
              key={filter}
              style={[
                styles.filterButton,
                selectedFilter === filter && styles.activeFilter,
              ]}
              onPress={() => setSelectedFilter(filter)}
            >
              <Text
                style={[
                  styles.filterText,
                  selectedFilter === filter && styles.activeFilterText,
                ]}
              >
                {filter}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {loading && (
          <ActivityIndicator
            size="large"
            color="#F5B900"
            style={styles.loader}
          />
        )}

        {!loading && filteredMemories.length > 0 && (
          <View style={styles.memoryList}>
            {filteredMemories.map((memory) => (
              <View key={memory.id} style={styles.memoryCard}>
                {memory.photos.length > 0 && (
                  <RNImage
                    source={{ uri: memory.photos[0].uri }}
                    style={styles.memoryImage}
                    resizeMode="cover"
                  />
                )}

                <View style={styles.memoryDetails}>
                  <Text style={styles.memoryTitle}>
                    {memory.title}
                  </Text>

                  <Text style={styles.memoryDescription}>
                    {memory.description || 'No description added.'}
                  </Text>

                  <Text style={styles.memoryDate}>
                    {memory.date}
                  </Text>

                  {memory.location !== '' && (
                    <View style={styles.memoryLocation}>
                      <MapPin size={15} color="#F5B900" />

                      <Text style={styles.locationText}>
                        {memory.location}
                      </Text>
                    </View>
                  )}

                  <Text style={styles.photoCount}>
                    {memory.photos.length} Photo(s)
                  </Text>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.photoScroll}
                  >
                    {memory.photos.map((photo, index) => (
                      <RNImage
                        key={`${memory.id}-${index}`}
                        source={{ uri: photo.uri }}
                        style={styles.smallPhoto}
                        resizeMode="cover"
                      />
                    ))}
                  </ScrollView>

                  <View style={styles.actionContainer}>
                    <TouchableOpacity
                      style={styles.updateButton}
                      onPress={() => openEditMemory(memory)}
                    >
                      <Pencil size={17} color="#252525" />

                      <Text style={styles.actionButtonText}>
                        Update
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.deleteButton}
                      onPress={() => confirmDeleteMemory(memory)}
                    >
                      <Trash2 size={17} color="#FFFFFF" />

                      <Text style={styles.deleteButtonText}>
                        Delete
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}

        {!loading && filteredMemories.length === 0 && (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIcon}>
              <MapPin size={42} color="#F5B900" />
            </View>

            <Text style={styles.emptyTitle}>
              {memories.length === 0
                ? 'No Memories Yet!'
                : 'No Memories Found!'}
            </Text>

            <Text style={styles.emptyDescription}>
              {memories.length === 0
                ? 'Your travel memories will appear here. Start capturing your beautiful journeys.'
                : 'Try another search or filter to find your memories.'}
            </Text>

            {memories.length === 0 && (
              <TouchableOpacity
                style={styles.createButton}
                onPress={openAddMemory}
              >
                <Plus size={19} color="#252525" />

                <Text style={styles.createButtonText}>
                  Create Your First Memory
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={editingMemory !== null}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setEditingMemory(null)}
      >
        <View style={styles.modalBackground}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Update Memory
              </Text>

              <TouchableOpacity
                onPress={() => setEditingMemory(null)}
                disabled={updatingMemory}
              >
                <X size={24} color="#252525" />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.inputLabel}>
                Memory Title *
              </Text>

              <TextInput
                style={styles.editInput}
                placeholder="Enter memory title"
                placeholderTextColor="#999999"
                value={editTitle}
                onChangeText={setEditTitle}
              />

              <Text style={styles.inputLabel}>
                Description
              </Text>

              <TextInput
                style={[styles.editInput, styles.descriptionInput]}
                placeholder="Enter description"
                placeholderTextColor="#999999"
                value={editDescription}
                onChangeText={setEditDescription}
                multiline
                textAlignVertical="top"
              />

              <Text style={styles.inputLabel}>
                Date *
              </Text>

              <TextInput
                style={styles.editInput}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#999999"
                value={editDate}
                onChangeText={setEditDate}
              />

              <Text style={styles.inputLabel}>
                Location
              </Text>

              <View style={styles.iconInput}>
                <MapPin size={19} color="#F5B900" />

                <TextInput
                  style={styles.iconTextInput}
                  placeholder="Type a location name"
                  placeholderTextColor="#999999"
                  value={editLocation}
                  onChangeText={(value) => {
                    setEditLocation(value);
                    setEditLocationCoordinates(null);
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

              {editLocationCoordinates && (
                <Text style={styles.coordinatesText}>
                  Selected coordinates: {editLocationCoordinates.latitude.toFixed(6)}, {editLocationCoordinates.longitude.toFixed(6)}
                </Text>
              )}

              <Text style={styles.editPhotoNote}>
                Existing photos will remain unchanged.
              </Text>

              <TouchableOpacity
                style={styles.saveButton}
                onPress={updateMemory}
                disabled={updatingMemory}
              >
                {updatingMemory ? (
                  <ActivityIndicator color="#252525" />
                ) : (
                  <>
                    <Save size={19} color="#252525" />

                    <Text style={styles.saveButtonText}>
                      Save Changes
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setEditingMemory(null)}
                disabled={updatingMemory}
              >
                <Text style={styles.cancelButtonText}>
                  Cancel
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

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
              <Text style={styles.mapTitle}>
                Select Location
              </Text>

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
    paddingBottom: 35,
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 25,
  },

  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#252525',
  },

  subtitle: {
    fontSize: 13,
    color: '#888888',
    marginTop: 6,
  },

  addButton: {
    width: 45,
    height: 45,
    borderRadius: 14,
    backgroundColor: '#FFD84D',
    justifyContent: 'center',
    alignItems: 'center',
  },

  countCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF9E8',
    padding: 18,
    borderRadius: 18,
    marginBottom: 22,
  },

  countIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },

  countNumber: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#252525',
  },

  countText: {
    fontSize: 13,
    color: '#888888',
    marginTop: 2,
  },

  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F7F7F7',
    borderRadius: 14,
    paddingHorizontal: 15,
    marginBottom: 20,
    height: 50,
  },

  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 14,
    color: '#252525',
  },

  filterContainer: {
    flexDirection: 'row',
    marginBottom: 25,
    gap: 10,
  },

  filterButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#F5F5F5',
  },

  activeFilter: {
    backgroundColor: '#FFD84D',
  },

  filterText: {
    fontSize: 13,
    color: '#777777',
    fontWeight: '500',
  },

  activeFilterText: {
    color: '#252525',
    fontWeight: 'bold',
  },

  loader: {
    marginTop: 40,
  },

  memoryList: {
    gap: 18,
  },

  memoryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EEEEEE',
    overflow: 'hidden',
  },

  memoryImage: {
    width: '100%',
    height: 200,
    backgroundColor: '#FFF9E8',
  },

  memoryDetails: {
    padding: 15,
  },

  memoryTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#252525',
  },

  memoryDescription: {
    fontSize: 13,
    color: '#777777',
    marginTop: 7,
  },

  memoryDate: {
    fontSize: 12,
    color: '#888888',
    marginTop: 10,
  },

  memoryLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 9,
  },

  locationText: {
    fontSize: 12,
    color: '#555555',
    marginLeft: 5,
    flex: 1,
  },

  photoCount: {
    fontSize: 12,
    color: '#777777',
    marginTop: 12,
    fontWeight: '600',
  },

  photoScroll: {
    marginTop: 10,
  },

  smallPhoto: {
    width: 95,
    height: 85,
    borderRadius: 10,
    marginRight: 9,
    backgroundColor: '#FFF9E8',
  },

  actionContainer: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },

  updateButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFD84D',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 7,
  },

  deleteButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E74C3C',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 7,
  },

  actionButtonText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#252525',
  },

  deleteButtonText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },

  modalBackground: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },

  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    maxHeight: '85%',
  },

  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 22,
  },

  modalTitle: {
    fontSize: 21,
    fontWeight: 'bold',
    color: '#252525',
  },

  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#252525',
    marginBottom: 8,
    marginTop: 12,
  },

  editInput: {
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 12,
    fontSize: 14,
    color: '#252525',
    backgroundColor: '#FAFAFA',
  },

  descriptionInput: {
    height: 90,
  },

  editPhotoNote: {
    fontSize: 12,
    color: '#888888',
    marginTop: 15,
    marginBottom: 5,
  },

  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFD84D',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 18,
    gap: 8,
  },

  saveButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#252525',
  },

  cancelButton: {
    alignItems: 'center',
    paddingVertical: 13,
    marginTop: 5,
  },

  cancelButtonText: {
    fontSize: 14,
    color: '#777777',
    fontWeight: '600',
  },

  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 15,
    paddingVertical: 45,
  },

  emptyIcon: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#FFF9E8',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },

  emptyTitle: {
    fontSize: 21,
    fontWeight: 'bold',
    color: '#252525',
    marginBottom: 10,
  },

  emptyDescription: {
    fontSize: 14,
    color: '#888888',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 25,
  },

  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFD84D',
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 14,
  },

  createButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#252525',
    marginLeft: 8,
  },

  iconInput: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 11,
    paddingHorizontal: 13,
    backgroundColor: '#FAFAFA',
  },

  iconTextInput: {
    flex: 1,
    marginLeft: 10,
    paddingVertical: 12,
    fontSize: 14,
    color: '#252525',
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