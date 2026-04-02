import './style.css'
import * as THREE from 'three'
import type { GameSettings, GameState, Obstacle, GameScreen } from './types'

const SETTINGS_KEY = 'dodge-game-settings'

const LANE_COUNT = 5
const LANE_WIDTH = 2
const TRACK_LENGTH = 150
const PLAYER_Z = 10
const OBSTACLE_START_Z = -TRACK_LENGTH

class Game {
  private scene: THREE.Scene
  private camera: THREE.PerspectiveCamera
  private renderer: THREE.WebGLRenderer
  private clock: THREE.Clock

  private player!: THREE.Group
  private playerMaterials: THREE.MeshStandardMaterial[] = []
  private thrusters: THREE.Mesh[] = []
  private obstacles: Obstacle[] = []
  private track!: THREE.Mesh

  private settings: GameSettings
  private state: GameState

  private targetLane: number = Math.floor(LANE_COUNT / 2)
  private currentLane: number = Math.floor(LANE_COUNT / 2)
  private playerVelocityX: number = 0

  private spawnTimer: number = 0
  private baseSpawnInterval: number = 1.2
  private obstacleSpeed: number = 35

  private animationId: number | null = null
  private stars!: THREE.Points

  constructor() {
    this.settings = this.loadSettings()
    this.state = {
      score: 0,
      lives: 3,
      maxLives: 3,
      survivalTime: 0,
      intensity: 1,
      isPlaying: false,
      isPaused: false,
      isGameOver: false,
      isInvincible: false,
      invincibleTimer: 0
    }

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      500
    )
    this.renderer = new THREE.WebGLRenderer({
      canvas: document.getElementById('game-canvas') as HTMLCanvasElement,
      antialias: true
    })
    this.clock = new THREE.Clock()

    this.init()
  }

  private loadSettings(): GameSettings {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY)
      if (saved) {
        return JSON.parse(saved)
      }
    } catch (e) {}
    return {
      reduceEffects: false,
      showHitHud: true
    }
  }

  private saveSettings() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings))
  }

  private init() {
    this.setupRenderer()
    this.setupLighting()
    this.setupEnvironment()
    this.createTrack()
    this.createPlayer()
    this.createStars()
    this.setupEvents()
    this.applySettings()
    this.animateBackground()
    this.onResize()
  }

  private setupRenderer() {
    this.renderer.setSize(window.innerWidth, window.innerHeight)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.2
    this.scene.fog = new THREE.FogExp2(0x0a0a1a, 0.008)
    this.scene.background = new THREE.Color(0x050510)
  }

  private setupLighting() {
    const ambientLight = new THREE.AmbientLight(0x404060, 0.4)
    this.scene.add(ambientLight)

    const mainLight = new THREE.DirectionalLight(0xffffff, 1.2)
    mainLight.position.set(10, 30, 20)
    mainLight.castShadow = true
    mainLight.shadow.mapSize.width = 2048
    mainLight.shadow.mapSize.height = 2048
    mainLight.shadow.camera.near = 0.5
    mainLight.shadow.camera.far = 100
    mainLight.shadow.camera.left = -30
    mainLight.shadow.camera.right = 30
    mainLight.shadow.camera.top = 30
    mainLight.shadow.camera.bottom = -30
    this.scene.add(mainLight)

    const fillLight = new THREE.DirectionalLight(0x8888ff, 0.4)
    fillLight.position.set(-10, 15, -10)
    this.scene.add(fillLight)

    const rimLight = new THREE.PointLight(0x00ff88, 0.8, 50)
    rimLight.position.set(0, 10, 30)
    this.scene.add(rimLight)
  }

  private setupEnvironment() {
    const glowColors = [0x00ff88, 0x00ccff, 0xff00ff]
    for (let i = 0; i < 20; i++) {
      const color = glowColors[i % 3]
      const light = new THREE.PointLight(color, 0.3, 30)
      light.position.set(
        (Math.random() - 0.5) * 40,
        5 + Math.random() * 20,
        -20 - Math.random() * 100
      )
      this.scene.add(light)
    }
  }

  private createTrack() {
    const trackGeometry = new THREE.PlaneGeometry(LANE_COUNT * LANE_WIDTH + 4, TRACK_LENGTH)
    const trackMaterial = new THREE.MeshStandardMaterial({
      color: 0x1a1a2e,
      roughness: 0.8,
      metalness: 0.2
    })
    this.track = new THREE.Mesh(trackGeometry, trackMaterial)
    this.track.rotation.x = -Math.PI / 2
    this.track.position.y = -0.5
    this.track.position.z = -TRACK_LENGTH / 2 + PLAYER_Z
    this.track.receiveShadow = true
    this.scene.add(this.track)

    const lineMaterial = new THREE.MeshStandardMaterial({
      color: 0x00ff88,
      emissive: 0x00ff88,
      emissiveIntensity: 0.3
    })

    for (let i = 0; i <= LANE_COUNT; i++) {
      const lineGeometry = new THREE.BoxGeometry(0.1, 0.05, TRACK_LENGTH)
      const line = new THREE.Mesh(lineGeometry, lineMaterial)
      line.position.set(
        (i - LANE_COUNT / 2) * LANE_WIDTH,
        0,
        -TRACK_LENGTH / 2 + PLAYER_Z
      )
      this.scene.add(line)
    }

    const edgeMaterial = new THREE.MeshStandardMaterial({
      color: 0x00ccff,
      emissive: 0x00ccff,
      emissiveIntensity: 0.5
    })

    for (const side of [-1, 1]) {
      const edgeGeometry = new THREE.BoxGeometry(0.3, 0.5, TRACK_LENGTH)
      const edge = new THREE.Mesh(edgeGeometry, edgeMaterial)
      edge.position.set(
        side * (LANE_COUNT * LANE_WIDTH / 2 + 1.5),
        0,
        -TRACK_LENGTH / 2 + PLAYER_Z
      )
      this.scene.add(edge)
    }
  }

  private createPlayer() {
    this.player = new THREE.Group()
    this.player.position.set(0, 0, PLAYER_Z)
    this.scene.add(this.player)
    this.playerMaterials = []
    this.thrusters = []

    const mainMaterial = new THREE.MeshStandardMaterial({
      color: 0x00ffaa,
      emissive: 0x00ff88,
      emissiveIntensity: 0.4,
      metalness: 0.7,
      roughness: 0.2
    })
    this.playerMaterials.push(mainMaterial)

    const cockpitMaterial = new THREE.MeshStandardMaterial({
      color: 0x88ffff,
      emissive: 0x00ccff,
      emissiveIntensity: 0.6,
      metalness: 0.9,
      roughness: 0.1,
      transparent: true,
      opacity: 0.9
    })
    this.playerMaterials.push(cockpitMaterial)

    const engineMaterial = new THREE.MeshStandardMaterial({
      color: 0xff6600,
      emissive: 0xff4400,
      emissiveIntensity: 0.8,
      metalness: 0.5,
      roughness: 0.3
    })
    this.playerMaterials.push(engineMaterial)

    const bodyGeometry = new THREE.CapsuleGeometry(0.4, 0.6, 8, 16)
    const body = new THREE.Mesh(bodyGeometry, mainMaterial)
    body.rotation.z = Math.PI / 2
    body.scale.set(1, 1, 1.5)
    body.castShadow = true
    this.player.add(body)

    const wingShape = new THREE.Shape()
    wingShape.moveTo(0, 0)
    wingShape.quadraticCurveTo(0.8, 0.1, 1.2, 0.4)
    wingShape.lineTo(1.2, 0.6)
    wingShape.quadraticCurveTo(0.8, 0.8, 0, 0.3)
    const wingGeometry = new THREE.ExtrudeGeometry(wingShape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02 })
    
    const wingLeft = new THREE.Mesh(wingGeometry, mainMaterial)
    wingLeft.rotation.y = Math.PI / 2
    wingLeft.position.set(-0.5, 0, 0)
    wingLeft.castShadow = true
    this.player.add(wingLeft)

    const wingRight = new THREE.Mesh(wingGeometry, mainMaterial)
    wingRight.rotation.y = -Math.PI / 2
    wingRight.scale.x = -1
    wingRight.position.set(0.5, 0, 0)
    wingRight.castShadow = true
    this.player.add(wingRight)

    const cockpitGeometry = new THREE.SphereGeometry(0.25, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2)
    const cockpit = new THREE.Mesh(cockpitGeometry, cockpitMaterial)
    cockpit.position.set(0, 0.2, -0.2)
    cockpit.scale.set(1, 1.2, 1.5)
    this.player.add(cockpit)

    const engineGeometry = new THREE.ConeGeometry(0.2, 0.5, 8)
    const engine1 = new THREE.Mesh(engineGeometry, engineMaterial)
    engine1.position.set(-0.35, -0.1, 0.5)
    engine1.rotation.x = Math.PI
    this.player.add(engine1)

    const engine2 = new THREE.Mesh(engineGeometry, engineMaterial)
    engine2.position.set(0.35, -0.1, 0.5)
    engine2.rotation.x = Math.PI
    this.player.add(engine2)

    const thrusterGeometry = new THREE.ConeGeometry(0.12, 0.6, 8)
    const thrusterMaterial = new THREE.MeshBasicMaterial({
      color: 0x00ffff,
      transparent: true,
      opacity: 0.8
    })
    const thruster1 = new THREE.Mesh(thrusterGeometry, thrusterMaterial)
    thruster1.position.set(-0.35, -0.1, 0.9)
    thruster1.rotation.x = Math.PI
    this.player.add(thruster1)
    this.thrusters.push(thruster1)

    const thruster2 = new THREE.Mesh(thrusterGeometry, thrusterMaterial)
    thruster2.position.set(0.35, -0.1, 0.9)
    thruster2.rotation.x = Math.PI
    this.player.add(thruster2)
    this.thrusters.push(thruster2)

    const glowGeometry = new THREE.TorusGeometry(0.8, 0.05, 8, 32)
    const glowMaterial = new THREE.MeshBasicMaterial({
      color: 0x00ffaa,
      transparent: true,
      opacity: 0.5
    })
    const glow = new THREE.Mesh(glowGeometry, glowMaterial)
    glow.rotation.x = -Math.PI / 2
    glow.position.y = -0.4
    this.player.add(glow)

    this.player.position.y = 0.7
    this.camera.position.set(0, 8, PLAYER_Z + 12)
    this.camera.lookAt(0, 0, PLAYER_Z - 10)
  }

  private createStars() {
    const starsGeometry = new THREE.BufferGeometry()
    const starCount = 2000
    const positions = new Float32Array(starCount * 3)
    const colors = new Float32Array(starCount * 3)

    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3
      const radius = 100 + Math.random() * 200
      const theta = Math.random() * Math.PI * 2
      const phi = Math.random() * Math.PI

      positions[i3] = radius * Math.sin(phi) * Math.cos(theta)
      positions[i3 + 1] = radius * Math.cos(phi) + 50
      positions[i3 + 2] = radius * Math.sin(phi) * Math.sin(theta) - 50

      const color = new THREE.Color()
      color.setHSL(0.55 + Math.random() * 0.2, 0.8, 0.6 + Math.random() * 0.4)
      colors[i3] = color.r
      colors[i3 + 1] = color.g
      colors[i3 + 2] = color.b
    }

    starsGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    starsGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))

    const starsMaterial = new THREE.PointsMaterial({
      size: 0.5,
      vertexColors: true,
      transparent: true,
      opacity: 0.8
    })

    this.stars = new THREE.Points(starsGeometry, starsMaterial)
    this.scene.add(this.stars)
  }

  private spawnObstacle() {
    const lane = Math.floor(Math.random() * LANE_COUNT)
    const obstacleType = Math.floor(Math.random() * 3)

    const group = new THREE.Group()

    const mainMaterial = new THREE.MeshStandardMaterial({
      color: 0xff3344,
      emissive: 0xff2222,
      emissiveIntensity: 0.6,
      metalness: 0.6,
      roughness: 0.3
    })

    const coreMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xff6666,
      emissiveIntensity: 1.2,
      metalness: 0.9,
      roughness: 0.1
    })

    if (obstacleType === 0) {
      const mainGeo = new THREE.OctahedronGeometry(0.8, 0)
      const main = new THREE.Mesh(mainGeo, mainMaterial)
      main.castShadow = true
      group.add(main)

      const coreGeo = new THREE.OctahedronGeometry(0.4, 0)
      const core = new THREE.Mesh(coreGeo, coreMaterial)
      group.add(core)

      for (let i = 0; i < 4; i++) {
        const spikeGeo = new THREE.ConeGeometry(0.15, 0.6, 6)
        const spike = new THREE.Mesh(spikeGeo, mainMaterial)
        const angle = (i / 4) * Math.PI * 2
        spike.position.set(
          Math.cos(angle) * 0.7,
          Math.sin(angle) * 0.7,
          0
        )
        spike.rotation.z = -angle + Math.PI / 2
        spike.castShadow = true
        group.add(spike)
      }
    } else if (obstacleType === 1) {
      const mainGeo = new THREE.TorusKnotGeometry(0.5, 0.15, 64, 8)
      const main = new THREE.Mesh(mainGeo, mainMaterial)
      main.castShadow = true
      group.add(main)

      const coreGeo = new THREE.IcosahedronGeometry(0.25, 0)
      const core = new THREE.Mesh(coreGeo, coreMaterial)
      group.add(core)
    } else {
      const mainGeo = new THREE.DodecahedronGeometry(0.7, 0)
      const main = new THREE.Mesh(mainGeo, mainMaterial)
      main.castShadow = true
      group.add(main)

      const ringGeo = new THREE.TorusGeometry(0.9, 0.08, 8, 32)
      const ring = new THREE.Mesh(ringGeo, coreMaterial)
      ring.rotation.x = Math.PI / 2
      group.add(ring)
    }

    const scale = 0.8 + Math.random() * 0.6
    group.scale.setScalar(scale)
    group.position.set(
      (lane - Math.floor(LANE_COUNT / 2)) * LANE_WIDTH,
      0.75,
      OBSTACLE_START_Z
    )
    group.userData.baseScale = scale

    const obstacle: Obstacle = { mesh: group, lane, z: OBSTACLE_START_Z }
    this.obstacles.push(obstacle)
    this.scene.add(group)
  }

  private setupEvents() {
    window.addEventListener('keydown', (e) => this.onKeyDown(e))
    window.addEventListener('resize', () => this.onResize())

    document.getElementById('start-btn')?.addEventListener('click', () => this.startGame())
    document.getElementById('settings-btn')?.addEventListener('click', () => this.showSettings())
    document.getElementById('close-settings-btn')?.addEventListener('click', () => this.closeSettings())
    document.getElementById('resume-btn')?.addEventListener('click', () => this.resumeGame())
    document.getElementById('restart-btn')?.addEventListener('click', () => this.restartGame())
    document.getElementById('replay-btn')?.addEventListener('click', () => this.restartGame())
    document.getElementById('title-btn')?.addEventListener('click', () => this.showTitle())

    const reduceEffects = document.getElementById('reduce-effects') as HTMLInputElement
    const showHitHud = document.getElementById('show-hit-hud') as HTMLInputElement
    
    reduceEffects.checked = this.settings.reduceEffects
    showHitHud.checked = this.settings.showHitHud

    reduceEffects.addEventListener('change', (e) => {
      this.settings.reduceEffects = (e.target as HTMLInputElement).checked
      this.saveSettings()
      this.applySettings()
    })

    showHitHud.addEventListener('change', (e) => {
      this.settings.showHitHud = (e.target as HTMLInputElement).checked
      this.saveSettings()
    })
  }

  private applySettings() {
    if (this.settings.reduceEffects) {
      this.scene.fog = new THREE.FogExp2(0x0a0a1a, 0.006)
    } else {
      this.scene.fog = new THREE.FogExp2(0x0a0a1a, 0.008)
    }
  }

  private onKeyDown(e: KeyboardEvent) {
    if (e.repeat) return

    const key = e.key.toLowerCase()

    if ((key === 'arrowleft' || key === 'a') && this.state.isPlaying && !this.state.isPaused) {
      this.targetLane = Math.max(0, this.targetLane - 1)
    }

    if ((key === 'arrowright' || key === 'd') && this.state.isPlaying && !this.state.isPaused) {
      this.targetLane = Math.min(LANE_COUNT - 1, this.targetLane + 1)
    }

    if (key === ' ') {
      e.preventDefault()
      if (this.state.isPlaying && !this.state.isGameOver) {
        if (this.state.isPaused) {
          this.resumeGame()
        } else {
          this.pauseGame()
        }
      }
    }

    if (key === 'r') {
      if (this.state.isPlaying || this.state.isGameOver) {
        this.restartGame()
      }
    }
  }

  private onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(window.innerWidth, window.innerHeight)
  }

  private showScreen(screen: GameScreen) {
    const screens = ['start', 'pause', 'gameover', 'settings']
    screens.forEach(s => {
      const el = document.getElementById(`${s}-screen`)
      if (el) el.classList.toggle('hidden', s !== screen)
    })

    document.getElementById('hud')?.classList.toggle('hidden', screen !== 'playing' && screen !== 'paused')
    document.getElementById('controls-hint')?.classList.toggle('hidden', screen !== 'playing' && screen !== 'paused')
  }

  private startGame() {
    this.resetState()
    this.state.isPlaying = true
    this.showScreen('playing')
    this.clock.start()
    this.startGameLoop()
  }

  private pauseGame() {
    this.state.isPaused = true
    this.showScreen('paused')
  }

  private resumeGame() {
    this.state.isPaused = false
    this.clock.start()
    this.showScreen('playing')
  }

  private restartGame() {
    this.clearObstacles()
    this.resetState()
    this.state.isPlaying = true
    this.showScreen('playing')
    this.clock.start()
  }

  private showTitle() {
    this.clearObstacles()
    this.resetState()
    this.state.isPlaying = false
    this.showScreen('start')
  }

  private showSettings() {
    this.showScreen('settings')
  }

  private closeSettings() {
    if (this.state.isPlaying) {
      this.showScreen(this.state.isPaused ? 'paused' : 'playing')
    } else {
      this.showScreen('start')
    }
  }

  private gameOver() {
    this.state.isGameOver = true
    this.state.isPlaying = false
    
    document.getElementById('final-score')!.textContent = Math.floor(this.state.score).toString()
    document.getElementById('final-time')!.textContent = this.formatTime(this.state.survivalTime)
    document.getElementById('final-intensity')!.textContent = this.state.intensity.toString()
    
    this.showScreen('gameover')
  }

  private resetState() {
    this.state = {
      score: 0,
      lives: 3,
      maxLives: 3,
      survivalTime: 0,
      intensity: 1,
      isPlaying: false,
      isPaused: false,
      isGameOver: false,
      isInvincible: false,
      invincibleTimer: 0
    }
    this.targetLane = Math.floor(LANE_COUNT / 2)
    this.currentLane = Math.floor(LANE_COUNT / 2)
    this.playerVelocityX = 0
    this.spawnTimer = 0
    this.obstacleSpeed = 35
    this.player.position.x = 0
    this.player.rotation.z = 0
    this.player.visible = true
    this.playerMaterials.forEach((m, i) => {
      m.emissiveIntensity = i === 0 ? 0.4 : i === 1 ? 0.6 : 0.8
    })
    this.updateHUD()
  }

  private clearObstacles() {
    this.obstacles.forEach(o => this.scene.remove(o.mesh))
    this.obstacles = []
  }

  private takeDamage() {
    if (this.state.isInvincible) return

    this.state.lives--
    this.state.isInvincible = true
    this.state.invincibleTimer = 1.5

    if (this.settings.showHitHud) {
      this.showHitIndicator()
    }

    if (!this.settings.reduceEffects) {
      this.shakeScreen()
    }

    if (this.state.lives <= 0) {
      this.gameOver()
    }

    this.updateHUD()
  }

  private showHitIndicator() {
    const indicator = document.getElementById('hit-indicator')
    if (indicator) {
      indicator.classList.remove('hidden')
      setTimeout(() => indicator.classList.add('hidden'), 300)
    }
  }

  private shakeScreen() {
    const container = document.getElementById('game-container')
    if (container) {
      container.style.animation = 'none'
      container.offsetHeight
      container.style.animation = 'screenShake 0.3s ease-out'
    }
  }

  private updateHUD() {
    document.getElementById('score')!.textContent = Math.floor(this.state.score).toString()
    document.getElementById('time')!.textContent = this.formatTime(this.state.survivalTime)
    document.getElementById('intensity')!.textContent = this.state.intensity.toString()
    
    const hearts = '❤️'.repeat(this.state.lives) + '🖤'.repeat(this.state.maxLives - this.state.lives)
    document.getElementById('lives')!.textContent = hearts
  }

  private formatTime(seconds: number): string {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  private startGameLoop() {
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId)
    }
    this.gameLoop()
  }

  private gameLoop() {
    this.animationId = requestAnimationFrame(() => this.gameLoop())

    const delta = Math.min(this.clock.getDelta(), 0.1)

    this.animateBackground()

    if (!this.state.isPlaying || this.state.isPaused || this.state.isGameOver) {
      this.renderer.render(this.scene, this.camera)
      return
    }

    this.state.survivalTime += delta
    this.state.score += delta * 10 * this.state.intensity

    const newIntensity = Math.floor(this.state.survivalTime / 15) + 1
    if (newIntensity !== this.state.intensity) {
      this.state.intensity = newIntensity
      this.obstacleSpeed = 35 + this.state.intensity * 3
      this.baseSpawnInterval = Math.max(0.4, 1.2 - this.state.intensity * 0.08)
    }

    const time = Date.now() * 0.001

    this.thrusters.forEach((thruster, i) => {
      const pulse = 0.8 + Math.sin(time * 15 + i * 2) * 0.3
      thruster.scale.set(1, pulse, 1)
      const mat = thruster.material as THREE.MeshBasicMaterial
      mat.opacity = 0.6 + Math.sin(time * 20 + i) * 0.2
    })

    if (this.state.isInvincible) {
      this.state.invincibleTimer -= delta
      if (this.state.invincibleTimer <= 0) {
        this.state.isInvincible = false
        this.playerMaterials.forEach(m => m.emissiveIntensity *= 0.5)
        this.player.visible = true
      } else {
        const flash = Math.sin(time * 30) > 0
        this.player.visible = flash
        if (flash) {
          this.playerMaterials.forEach(m => m.emissiveIntensity = 1.5)
        }
      }
    }

    if (this.currentLane !== this.targetLane) {
      const targetX = (this.targetLane - Math.floor(LANE_COUNT / 2)) * LANE_WIDTH
      const springStrength = 12
      const damping = 0.82
      
      const forceX = (targetX - this.player.position.x) * springStrength
      this.playerVelocityX += forceX * delta
      this.playerVelocityX *= damping
      this.player.position.x += this.playerVelocityX

      if (Math.abs(this.player.position.x - targetX) < 0.02 && Math.abs(this.playerVelocityX) < 0.02) {
        this.currentLane = this.targetLane
        this.player.position.x = targetX
        this.playerVelocityX = 0
      }
    }

    if (!this.settings.reduceEffects) {
      const tiltAmount = -this.playerVelocityX * 0.25
      this.player.rotation.z = THREE.MathUtils.lerp(this.player.rotation.z, tiltAmount, 0.15)
      
      const targetCamX = this.player.position.x * 0.3
      this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, targetCamX, 0.05)
    }

    this.spawnTimer += delta
    if (this.spawnTimer >= this.baseSpawnInterval) {
      this.spawnObstacle()
      this.spawnTimer = 0
    }

    const speed = this.obstacleSpeed * delta
    const playerX = this.player.position.x
    const rotationSpeed = delta * 3

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obstacle = this.obstacles[i]
      obstacle.z += speed
      obstacle.mesh.position.z = obstacle.z
      
      obstacle.mesh.rotation.x += rotationSpeed
      obstacle.mesh.rotation.y += rotationSpeed * 0.7
      obstacle.mesh.rotation.z += rotationSpeed * 0.5

      const distanceToPlayer = Math.abs(obstacle.z - PLAYER_Z)
      if (distanceToPlayer < 20) {
        const baseScale = obstacle.mesh.userData.baseScale || 1
        const pulseAmount = 1 + Math.sin(time * 8 + i) * 0.05 * (1 - distanceToPlayer / 20)
        obstacle.mesh.scale.setScalar(baseScale * pulseAmount)
      }

      if (distanceToPlayer < 1) {
        if (Math.abs(obstacle.mesh.position.x - playerX) < 1.2) {
          this.takeDamage()
        }
      }

      if (obstacle.z > PLAYER_Z + 5) {
        this.scene.remove(obstacle.mesh)
        this.obstacles.splice(i, 1)
        this.state.score += 5 * this.state.intensity
      }
    }

    if (!this.settings.reduceEffects) {
      const bobY = 0.7 + Math.sin(Date.now() * 0.003) * 0.05
      this.player.position.y = bobY
    }

    this.updateHUD()
    this.renderer.render(this.scene, this.camera)
  }

  private animateBackground() {
    if (this.stars) {
      this.stars.rotation.y += 0.0001
      this.stars.rotation.x += 0.00005
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new Game()
})
