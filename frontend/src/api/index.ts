import type { CinemaApi } from '../types'
import { mockApi } from './mock'
import { jellyfinApi } from './jellyfin'

export const IS_JELLYFIN = import.meta.env.VITE_BACKEND === 'jellyfin'

export const api: CinemaApi = IS_JELLYFIN ? jellyfinApi : mockApi
