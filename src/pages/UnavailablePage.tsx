import { RegistryUnavailableError } from '@/api/errors'
import { UnavailableState } from '@/components/organisms/ErrorState'

export function UnavailablePage() {
  return <UnavailableState error={new RegistryUnavailableError('/products')} />
}
