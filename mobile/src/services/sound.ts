import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

class SoundController {
  private isMuted: boolean = false;
  private isVibrationEnabled: boolean = true;

  public setMuted(muted: boolean) {
    this.isMuted = muted;
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    return this.isMuted;
  }

  public toggleVibration(): boolean {
    this.isVibrationEnabled = !this.isVibrationEnabled;
    return this.isVibrationEnabled;
  }

  public getVibrationEnabled(): boolean {
    return this.isVibrationEnabled;
  }

  public triggerHaptic(type: 'light' | 'medium' | 'heavy' | 'success' | 'warning' = 'light') {
    if (!this.isVibrationEnabled || Platform.OS === 'web') return;

    try {
      if (type === 'light') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      else if (type === 'medium') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      else if (type === 'heavy') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      else if (type === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      else if (type === 'warning') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } catch {
      // Graceful fallback
    }
  }

  public playChip() {
    this.triggerHaptic('light');
  }

  public playCheck() {
    this.triggerHaptic('medium');
  }

  public playFold() {
    this.triggerHaptic('light');
  }

  public playWin() {
    this.triggerHaptic('success');
  }

  public playAlert() {
    this.triggerHaptic('warning');
  }
}

export const soundManager = new SoundController();
