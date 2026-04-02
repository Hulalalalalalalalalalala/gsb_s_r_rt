export interface GameSettings {
  reduceEffects: boolean
  showHitHud: boolean
}

export interface GameState {
  score: number
  lives: number
  maxLives: number
  survivalTime: number
  intensity: number
  isPlaying: boolean
  isPaused: boolean
  isGameOver: boolean
  isInvincible: boolean
  invincibleTimer: number
}

export interface Obstacle {
  mesh: THREE.Object3D
  lane: number
  z: number
}

export type GameScreen = 'start' | 'playing' | 'paused' | 'gameover' | 'settings'
