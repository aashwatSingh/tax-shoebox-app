import { View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Button } from '@/components/Button';
import { HeaderBar } from '@/components/HeaderBar';
import { colors, spacing, type } from '@/theme/colors';

export default function AuthIndex() {
  const router = useRouter();
  
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.paper }}>
      <HeaderBar 
        title=""
        rightSlot={
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button 
              label="Sign in" 
              variant="ghost" 
              size="sm" 
              onPress={() => router.push('/sign-in')} 
            />
            <Button 
              label="Sign up" 
              variant="primary" 
              size="sm" 
              onPress={() => router.push('/sign-up')} 
            />
          </View>
        }
      />
      <View style={{ flex: 1, padding: spacing.xl, justifyContent: 'center' }}>
        <Text style={[type.h1, { fontSize: 32, marginBottom: spacing.md }]}>
          Tax Shoebox
        </Text>
        <Text style={[type.body, { color: colors.inkSoft, fontSize: 18, lineHeight: 26 }]}>
          The careful way to keep your receipts. Photograph receipts as you go, get a clean Schedule C summary your accountant will love.
        </Text>
      </View>
    </SafeAreaView>
  );
}
