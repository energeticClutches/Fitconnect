import React, { useState } from 'react';
import { Touchable } from '../shared';
import { StyleSheet, Text, View, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useStore } from '../core/store';
import { Colors, Rounded, Typography, Spacing, Overlay } from '../constants/theme';
import { GlassCard } from '../shared/GlassCard';
import { Button } from '../shared/Button';
import { Input } from '../shared/Input';
import * as ImagePicker from 'expo-image-picker';
import { StatsCollectionModal } from '../components/StatsCollectionModal';

// Local identifiers, not remote URLs. These were previously Unsplash links, which
// meant a "fully private and offline" profile silently fetched images from a third
// party on every dashboard render and showed a broken avatar with no connection.
// A picked photo still stores its local file:// URI, which works offline.
const PRESET_AVATARS = ['preset:0', 'preset:1', 'preset:2'];

export default function AuthScreen() {
  const router = useRouter();
  const registerUser = useStore(state => state.registerUser);
  
  const [username, setUsername] = useState('Alex');
  const [selectedAvatar, setSelectedAvatar] = useState(PRESET_AVATARS[0]);

  const [step, setStep] = useState(1);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });

    if (!result.canceled && result.assets[0].uri) {
      setSelectedAvatar(result.assets[0].uri);
    }
  };

  const handleRegister = () => {
    if (!username.trim()) return;
    
    // Create local user profile first
    registerUser(username.trim(), selectedAvatar);
    
    // Move to step 2 (Stats Collection)
    setStep(2);
  };

  const handleStatsComplete = () => {
    // Redirect to home dashboard
    router.replace('/(tabs)/home');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {/* Header section */}
          <View style={styles.header}>
            <Text style={styles.brand}>FitConnect<Text style={styles.accent}>.</Text></Text>
            <Text style={styles.welcome}>Welcome back.</Text>
            <Text style={styles.subtitle}>Create your local, high-performance training profile. Your data remains fully private and offline.</Text>
          </View>

          {/* Form container */}
          <GlassCard style={styles.formCard} glow>
            <Input
              label="Username"
              placeholder="e.g. Alex, Jordan, Sarah"
              value={username}
              onChangeText={setUsername}
            />

            {/* Avatar Select */}
            <View style={styles.avatarSection}>
              <Text style={styles.avatarLabel}>Choose Avatar</Text>
              <View style={styles.avatarRow}>
                {PRESET_AVATARS.map((avatar, idx) => {
                  const isSelected = selectedAvatar === avatar;
                  return (
                    <Touchable
                      key={idx}
                      onPress={() => setSelectedAvatar(avatar)}
                      style={[
                        styles.avatarWrapper,
                        isSelected && styles.avatarSelected
                      ]}
                    >
                      <View style={[
                        styles.avatarDot,
                        { backgroundColor: isSelected ? Colors.primary : Colors.surfaceContainerHighest }
                      ]} />
                      <Text style={styles.avatarIndex}>Avatar {idx + 1}</Text>
                    </Touchable>
                  );
                })}
              </View>

              <Touchable
                onPress={pickImage}
                style={[
                  styles.uploadBtn,
                  !PRESET_AVATARS.includes(selectedAvatar) && styles.uploadBtnSelected
                ]}
              >
                <MaterialIcons 
                  name="photo-camera" 
                  size={20} 
                  color={!PRESET_AVATARS.includes(selectedAvatar) ? Colors.primary : Colors.textSecondary} 
                />
                <Text style={[
                  styles.uploadBtnText,
                  !PRESET_AVATARS.includes(selectedAvatar) && styles.uploadBtnTextSelected
                ]}>
                  {!PRESET_AVATARS.includes(selectedAvatar) ? 'Custom Avatar Selected' : 'Upload Custom Image'}
                </Text>
              </Touchable>
            </View>

            <Button
              title="Initialize Performance Engine"
              onPress={handleRegister}
              disabled={!username.trim()}
              hapticFeedback="success"
              style={styles.submitBtn}
            />
          </GlassCard>

          <View style={styles.footer}>
            <Text style={styles.footerText}>100% OFFLINE  │  ZERO SERVER DEPENDENCY  │  LOCAL SQLITE</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <StatsCollectionModal 
        visible={step === 2} 
        onComplete={handleStatsComplete} 
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.marginMobile,
    paddingVertical: Spacing.xl,
    gap: Spacing.xl,
  },
  header: {
    gap: Spacing.base,
  },
  brand: {
    ...Typography.headlineLgMobile,
    color: Colors.primary,
    fontWeight: '800',
    letterSpacing: -1.0,
  },
  accent: {
    color: Colors.text,
  },
  welcome: {
    ...Typography.displayLg,
    color: Colors.text,
    fontWeight: '800',
    letterSpacing: -1.5,
  },
  subtitle: {
    ...Typography.bodyMd,
    color: Colors.textSecondary,
    lineHeight: 24,
  },
  formCard: {
    gap: Spacing.md,
  },
  avatarSection: {
    gap: Spacing.xs,
  },
  avatarLabel: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  avatarRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  avatarWrapper: {
    flex: 1,
    height: 48,
    borderRadius: Rounded.default,
    backgroundColor: Colors.surfaceDim,
    borderColor: Overlay.fill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  avatarSelected: {
    borderColor: Colors.primary,
  },
  avatarDot: {
    width: 8,
    height: 8,
    borderRadius: Rounded.full,
  },
  avatarIndex: {
    ...Typography.labelSm,
    color: Colors.text,
  },
  submitBtn: {
    marginTop: Spacing.xs,
  },
  uploadBtn: {
    marginTop: Spacing.xs,
    height: 48,
    borderRadius: Rounded.default,
    backgroundColor: Colors.surfaceDim,
    borderColor: Overlay.fill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  uploadBtnSelected: {
    borderColor: Colors.primary,
    backgroundColor: Overlay.primaryFaint,
  },
  uploadBtnText: {
    ...Typography.labelMd,
    color: Colors.textSecondary,
  },
  uploadBtnTextSelected: {
    color: Colors.text,
  },
  footer: {
    alignItems: 'center',
  },
  footerText: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    fontSize: 10,
    letterSpacing: 1.0,
    opacity: 0.5,
  },
});
