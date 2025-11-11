import { Ionicons } from '@expo/vector-icons';
import { Audio, AVPlaybackStatus, ResizeMode, Video } from 'expo-av';
import React, { useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewabilityConfig,
  ViewToken,
} from 'react-native';

interface Clip {
  id: string;
  title: string;
  hlsUrl: string;
  duration: number;
  order: number;
}

interface VerticalVideoPlayerProps {
  clips: Clip[];
  initialClipIndex: number;
  onClipChange: (clipIndex: number) => void;
  onProgress: (clipIndex: number, currentTime: number, duration: number) => void;
  filmTitle: string;
}

interface VideoItemProps {
  clip: Clip;
  isVisible: boolean;
  clipIndex: number;
  totalClips: number;
  filmTitle: string;
  onProgress: (currentTime: number, duration: number) => void;
  shouldAutoPlay: boolean;
  onUserStartedPlaying: () => void;
}

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

// Individual video item component
const VideoItem: React.FC<VideoItemProps> = ({ 
  clip, 
  isVisible, 
  clipIndex, 
  totalClips, 
  filmTitle,
  onProgress,
  shouldAutoPlay,
  onUserStartedPlaying
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);
  const videoRef = useRef<Video>(null);
  const controlsTimeoutRef = useRef<number | null>(null);
  const [startTime, setStartTime] = useState<number>(0);
  const hasSeekedRef = useRef<boolean>(false);
  const hasAutoPlayedRef = useRef<boolean>(false);

  // Handle visibility changes
  useEffect(() => {
    if (!isVisible && videoRef.current) {
      // Pause video when not visible
      videoRef.current.pauseAsync();
      setIsPlaying(false);
    }
  }, [isVisible]);

  // Auto-hide controls after 2 seconds
  useEffect(() => {
    if (showControls) {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
      }, 2000);
    }
    
    return () => {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
    };
  }, [showControls]);

  // Parse ?start=<seconds> query param from the clip URL (demo-only)
  useEffect(() => {
    hasSeekedRef.current = false;
    hasAutoPlayedRef.current = false;
    try {
      const m = clip.hlsUrl.match(/[?&]start=(\d+)/);
      const s = m ? parseInt(m[1], 10) : 0;
      setStartTime(Number.isNaN(s) ? 0 : s);
    } catch (e) {
      setStartTime(0);
    }
  }, [clip.hlsUrl]);

  const togglePlayPause = async () => {
    if (!videoRef.current || !isLoaded) return;
    
    try {
      if (isPlaying) {
        await videoRef.current.pauseAsync();
        setIsPlaying(false);
      } else {
        await videoRef.current.playAsync();
        setIsPlaying(true);
      }
      setShowControls(true); // Show controls when play state changes
    } catch (error) {
      console.error('Error toggling play/pause:', error);
    }
  };

  const toggleControls = () => {
    setShowControls(!showControls);
  };

  const handlePlaybackStatusUpdate = async (status: AVPlaybackStatus) => {
    if (status.isLoaded) {
      setIsLoaded(true);
      const currentTimeSeconds = status.positionMillis / 1000;
      const durationSeconds = status.durationMillis ? status.durationMillis / 1000 : 0;
      
      setCurrentTime(currentTimeSeconds);
      setDuration(durationSeconds);
      setIsPlaying(status.isPlaying);
      
      // Call progress callback
      onProgress(currentTimeSeconds, durationSeconds);
      
      // Demo: seek to startTime if provided (only once)
      if (!hasSeekedRef.current && isVisible && startTime > 0) {
        try {
          await videoRef.current?.setPositionAsync(startTime * 1000);
          hasSeekedRef.current = true;
        } catch (e) {}
      }

      // Auto-play only on initial load (after seeking) or when clip becomes visible
      if (!hasAutoPlayedRef.current && isVisible && !status.isPlaying && !status.didJustFinish) {
        // Only auto-play if we've finished seeking or there's no startTime to seek to
        if (hasSeekedRef.current || startTime === 0) {
          try {
            await videoRef.current?.playAsync();
            hasAutoPlayedRef.current = true;
          } catch (e) {
            console.error('Error auto-playing video:', e);
          }
        }
      }
      
      // Handle video end
      if (status.didJustFinish) {
        setIsPlaying(false);
        setShowControls(true);
      }
    } else {
      setIsLoaded(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const progressPercentage = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <View style={styles.videoItem}>
      <TouchableOpacity 
        style={styles.videoContainer} 
        activeOpacity={1}
        onPress={toggleControls}
      >
        <Video
          ref={videoRef}
          source={{ uri: clip.hlsUrl }}
          style={styles.video}
          resizeMode={ResizeMode.COVER}
          shouldPlay={false} // We'll control playback manually
          isLooping={false}
          onPlaybackStatusUpdate={handlePlaybackStatusUpdate}
          useNativeControls={false}
          volume={1.0}
          isMuted={false} // Explicitly set to not muted
          shouldCorrectPitch={true}
          rate={1.0}
        />

        {/* Loading Indicator */}
        {!isLoaded && (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading...</Text>
          </View>
        )}

        {/* Play/Pause Button Overlay */}
        {(showControls || !isPlaying) && (
          <TouchableOpacity
            style={styles.playButtonOverlay}
            onPress={togglePlayPause}
            activeOpacity={0.9}
          >
            <View style={styles.playButton}>
              <Ionicons 
                name={isPlaying ? 'pause' : 'play'} 
                size={60} 
                color="rgba(255, 255, 255, 0.9)" 
              />
            </View>
          </TouchableOpacity>
        )}

        {/* Right Side Info Panel */}
        <View style={styles.rightPanel}>
          {/* Clip Counter */}
          <View style={styles.clipCounter}>
            <Text style={styles.clipCounterText}>
              {clipIndex + 1}/{totalClips}
            </Text>
          </View>

          {/* Progress Indicator */}
          <View style={styles.verticalProgressContainer}>
            <View style={styles.verticalProgressBar}>
              <View 
                style={[
                  styles.verticalProgressFill, 
                  { height: `${progressPercentage}%` }
                ]} 
              />
            </View>
          </View>
        </View>

        {/* Bottom Info Panel */}
        <View style={styles.bottomPanel}>
          <View style={styles.clipInfo}>
            <Text style={styles.filmTitle}>{filmTitle}</Text>
            <Text style={styles.clipTitle}>{clip.title}</Text>
            <Text style={styles.timeInfo}>
              {formatTime(currentTime)} / {formatTime(duration)}
            </Text>
          </View>
        </View>

        {/* Swipe Instructions (show briefly) */}
        {showControls && (
          <View style={styles.swipeInstructions}>
            <Text style={styles.swipeText}>
              Swipe up/down to change clips
            </Text>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
};

// Main vertical video player component
export default function VerticalVideoPlayer({
  clips,
  initialClipIndex,
  onClipChange,
  onProgress,
  filmTitle,
}: VerticalVideoPlayerProps) {
  const [currentIndex, setCurrentIndex] = useState(initialClipIndex);
  const [hasUserStartedPlaying, setHasUserStartedPlaying] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  // Configure audio session on mount
  useEffect(() => {
    const configureAudio = async () => {
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true, // This allows audio to play even in silent mode
          staysActiveInBackground: false,
          shouldDuckAndroid: true,
          playThroughEarpieceAndroid: false,
        });
      } catch (error) {
        console.error('Error configuring audio:', error);
      }
    };
    
    configureAudio();
  }, []);

  // Viewability config - video is considered viewable when 70% visible
  const viewabilityConfig: ViewabilityConfig = {
    itemVisiblePercentThreshold: 70,
    minimumViewTime: 100,
  };

  const onViewableItemsChanged = ({ viewableItems }: { viewableItems: ViewToken[] }) => {
    if (viewableItems.length > 0) {
      const newIndex = viewableItems[0].index!;
      setCurrentIndex(newIndex);
      onClipChange(newIndex);
    }
  };

  // Handle progress for the current clip
  const handleProgress = (currentTime: number, duration: number) => {
    onProgress(currentIndex, currentTime, duration);
  };

  const renderVideoItem = ({ item, index }: { item: Clip; index: number }) => {
    return (
      <VideoItem
        clip={item}
        isVisible={index === currentIndex}
        clipIndex={index}
        totalClips={clips.length}
        filmTitle={filmTitle}
        onProgress={handleProgress}
        shouldAutoPlay={hasUserStartedPlaying}
        onUserStartedPlaying={() => setHasUserStartedPlaying(true)}
      />
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar hidden />
      <FlatList
        ref={flatListRef}
        data={clips}
        renderItem={renderVideoItem}
        keyExtractor={(item) => item.id}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={screenHeight}
        snapToAlignment="start"
        decelerationRate="fast"
        viewabilityConfig={viewabilityConfig}
        onViewableItemsChanged={onViewableItemsChanged}
        initialScrollIndex={initialClipIndex}
        getItemLayout={(data, index) => ({
          length: screenHeight,
          offset: screenHeight * index,
          index,
        })}
        removeClippedSubviews={false} // Important for video performance
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  videoItem: {
    width: screenWidth,
    height: screenHeight,
  },
  videoContainer: {
    flex: 1,
    position: 'relative',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  loadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
  },
  loadingText: {
    color: '#1a1a1a',
    fontSize: 18,
  },
  playButtonOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    borderRadius: 50,
    padding: 20,
  },
  rightPanel: {
    position: 'absolute',
    right: 15,
    top: 100,
    bottom: 150,
    alignItems: 'center',
    justifyContent: 'space-between',
    pointerEvents: 'none', // Don't block touches
  },
  clipCounter: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  clipCounterText: {
    color: '#c382b2',
    fontSize: 14,
    fontWeight: 'bold',
  },
  verticalProgressContainer: {
    width: 4,
    height: 200,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  verticalProgressBar: {
    width: '100%',
    height: '100%',
    justifyContent: 'flex-end',
  },
  verticalProgressFill: {
    width: '100%',
    backgroundColor: '#c382b2',
    borderRadius: 2,
  },
  bottomPanel: {
    position: 'absolute',
    bottom: 50,
    left: 20,
    right: 80,
    pointerEvents: 'none', // Don't block touches
  },
  clipInfo: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    padding: 15,
    borderRadius: 10,
  },
  filmTitle: {
    color: '#c382b2',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  clipTitle: {
    color: '#1a1a1a',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  timeInfo: {
    color: '#666',
    fontSize: 14,
  },
  swipeInstructions: {
    position: 'absolute',
    top: 60,
    left: 20,
    right: 20,
    alignItems: 'center',
    pointerEvents: 'none', // Don't block touches
  },
  swipeText: {
    color: '#1a1a1a',
    fontSize: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
    textAlign: 'center',
  },
});