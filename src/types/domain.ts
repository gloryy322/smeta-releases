export type ObjectStatus =
  | 'Новый'
  | 'Замер'
  | 'Первичный осмотр'
  | 'Подготовка сметы'
  | 'Согласование'
  | 'В работе'
  | 'Пауза'
  | 'Завершён'
  | 'Архив'

export interface ObjectContact {
  id: string
  name: string
  role: string
  phone: string
}

export interface EstimateObject {
  id: string
  title: string
  address?: string
  customer?: string
  customerPhone?: string
  foremanName?: string
  foremanPhone?: string
  contacts?: ObjectContact[]
  area?: number | null
  floors?: number | null
  baths?: number | null
  points?: number | null
  boiler?: string
  engineeringSystems?: string[]
  description?: string
  type?: string
  engineering?: string
  accessCode?: string
  accessNote?: string
  accessTags?: string[]
  startDate?: string
  dueDate?: string
  paidAmount?: number | null
  coverPhotoId?: string
  status: string
  estimateIds?: string[]
  createdAt?: string
  updatedAt?: string
  history?: { id?: string; at: string; text: string }[]
}

export interface ObjectNoteTask {
  text: string
  done: boolean
  qty?: number
  unit?: string
  urgent?: boolean
}

export interface ObjectNote {
  id: string
  title: string
  body: string
  created: string
  updated: string
  tag?: string
  room?: string
  pinned?: boolean
  archived?: boolean
  tasks?: ObjectNoteTask[]
  scheduled?: string
}

export interface PhotoAnnotation {
  id: string
  x1: number
  y1: number
  x2: number
  y2: number
  label: string
}

export interface ObjectPhoto {
  id: string
  objectId: string
  storageKey?: string
  nativeFile?: boolean
  mime?: string
  thumbnail?: Blob
  image?: Blob
  title?: string
  description?: string
  created: string
  updated?: string
  takenAt?: string
  categoryId?: string
  subcategoryId?: string
  stage?: string
  hiddenWork?: boolean
  annotations?: PhotoAnnotation[]
}

export interface HomeEstimateItem {
  id: string
  title: string
  subtitle: string
  total: string
  rawTotal: number
}
