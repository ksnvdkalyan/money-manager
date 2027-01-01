import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { Image, View } from 'react-native';
import { Card, Divider, Row, Screen, T } from '../components/ui';

const repo = Constants.expoConfig?.extra?.repo as string | undefined;
export default function About() {
  return (
    <Screen title="About">
      <View style={{ alignItems: 'center', gap: 8, paddingVertical: 20 }}>
        <Image source={require('../../assets/icon.png')} style={{ width: 88, height: 88, borderRadius: 22 }} accessibilityIgnoresInvertColors />
        <T v="title" style={{ fontSize: 22, marginTop: 8 }}>Money Manager</T>
        <T v="sub">Version {Constants.expoConfig?.version}</T>
      </View>
      <Card>
        <Row icon="lock-outline" title="Your data stays on this phone" sub="No account, no ads, no tracking. It leaves only when you export it or turn on Google Drive backup." />
        {repo && <><Divider inset={60} /><Row icon="github" title="Source code and updates" onPress={() => void Linking.openURL(repo)} /></>}
      </Card>
    </Screen>
  );
}
