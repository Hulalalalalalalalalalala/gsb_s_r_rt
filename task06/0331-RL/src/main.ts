import * as THREE from 'three'

interface GameState {
  score: number
  lives: number
  time: number
  level: number
  isPlaying: boolean
  isPaused: boolean
  isInvincible: boolean
  invincibleTimer: number
}

interface Settings {
  reduceEffects: boolean
  showHitIndicator: boolean
}

interface Obstacle {
  mesh: THREE.Group
  speed: number
}

const LANE_COUNT = 5
const LANE_WIDTH = 2
const MAX_LIVES = 3
const INVINCIBLE_DURATION = 2

class Game {
  private scene!: THREE.Scene
  private camera!: THREE.PerspectiveCamera
  private renderer!: THREE.WebGLRenderer
  private canvas: HTMLCanvasElement

  private player!: THREE.Group
  private playerMaterial!: THREE.MeshStandardMaterial
  private engineFlames: THREE.Mesh[] = []
  private trail!: THREE.Points
  private trailPositions!: Float32Array
  private trailIndex: number = 0
  private obstacles: Obstacle[] = []
  private particles!: THREE.Points

  private gameState!: GameState
  private settings!: Settings

  private keys: Set<string> = new Set()
  private targetLane: number = 2

  private lastObstacleTime: number = 0
  private clock: THREE.Clock = new THREE.Clock()

  constructor() {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement
    
    this.loadSettings()
    
    this.gameState = {
      score: 0,
      lives: MAX_LIVES,
      time: 0,
      level: 1,
      isPlaying: false,
      isPaused: false,
      isInvincible: false,
      invincibleTimer: 0
    }

    this.initThree()
    this.setupEventListeners()
    this.animate()
  }

  private loadSettings() {
    const saved = localStorage.getItem('dodgeGameSettings')
    if (saved) {
      this.settings = JSON.parse(saved)
    } else {
      this.settings = {
        reduceEffects: false,
        showHitIndicator: true
      }
    }
    
    const reduceEffectsCheckbox = document.getElementById('reduce-effects') as HTMLInputElement
    const showHitCheckbox = document.getElementById('show-hit') as HTMLInputElement
    reduceEffectsCheckbox.checked = this.settings.reduceEffects
    showHitCheckbox.checked = this.settings.showHitIndicator
  }

  private saveSettings() {
    localStorage.setItem('dodgeGameSettings', JSON.stringify(this.settings))
  }

  private initThree() {
    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x050515)
    this.scene.fog = new THREE.FogExp2(0x050515, 0.012)

    this.camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 500)
    this.camera.position.set(0, 7, 11)
    this.camera.lookAt(0, 1, -25)

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true
    })
    this.renderer.setSize(window.innerWidth, window.innerHeight)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.4

    this.addLights()
    this.createTrack()
    this.createParticles()
    this.createPlayer()
  }

  private addLights() {
    const hemiLight = new THREE.HemisphereLight(0x8899ff, 0x332255, 0.6)
    this.scene.add(hemiLight)

    const mainLight = new THREE.DirectionalLight(0xfff5e6, 1.8)
    mainLight.position.set(8, 20, 10)
    mainLight.castShadow = true
    mainLight.shadow.mapSize.width = 2048
    mainLight.shadow.mapSize.height = 2048
    mainLight.shadow.camera.near = 0.5
    mainLight.shadow.camera.far = 150
    mainLight.shadow.camera.left = -20
    mainLight.shadow.camera.right = 20
    mainLight.shadow.camera.top = 25
    mainLight.shadow.camera.bottom = -25
    mainLight.shadow.bias = -0.0001
    this.scene.add(mainLight)

    const fillLight = new THREE.DirectionalLight(0x00d4ff, 0.6)
    fillLight.position.set(-8, 8, -15)
    this.scene.add(fillLight)

    const rimLight = new THREE.DirectionalLight(0xff5599, 0.5)
    rimLight.position.set(0, 8, -30)
    this.scene.add(rimLight)

    const pointLight1 = new THREE.PointLight(0x00ffff, 0.8, 50)
    pointLight1.position.set(-8, 5, -40)
    this.scene.add(pointLight1)

    const pointLight2 = new THREE.PointLight(0xff00aa, 0.8, 50)
    pointLight2.position.set(8, 5, -60)
    this.scene.add(pointLight2)
  }

  private createTrack() {
    const trackGeometry = new THREE.PlaneGeometry(20, 250, 50, 50)
    const trackMaterial = new THREE.MeshStandardMaterial({
      color: 0x0d0d25,
      roughness: 0.9,
      metalness: 0.1
    })
    const track = new THREE.Mesh(trackGeometry, trackMaterial)
    track.rotation.x = -Math.PI / 2
    track.position.z = -100
    track.receiveShadow = true
    this.scene.add(track)

    const edgeGeometry = new THREE.BoxGeometry(0.3, 0.2, 250)
    const edgeMaterial = new THREE.MeshStandardMaterial({
      color: 0x7b2ff7,
      emissive: 0x7b2ff7,
      emissiveIntensity: 0.8
    })
    
    const leftEdge = new THREE.Mesh(edgeGeometry, edgeMaterial)
    leftEdge.position.x = -5
    leftEdge.position.y = 0.1
    leftEdge.position.z = -100
    this.scene.add(leftEdge)

    const rightEdge = new THREE.Mesh(edgeGeometry, edgeMaterial)
    rightEdge.position.x = 5
    rightEdge.position.y = 0.1
    rightEdge.position.z = -100
    this.scene.add(rightEdge)

    const lineMaterial = new THREE.MeshStandardMaterial({
      color: 0x00d4ff,
      emissive: 0x00d4ff,
      emissiveIntensity: 0.7
    })

    for (let i = 1; i < LANE_COUNT; i++) {
      for (let z = 0; z > -200; z -= 3) {
        const dashGeometry = new THREE.BoxGeometry(0.08, 0.08, 1.5)
        const dash = new THREE.Mesh(dashGeometry, lineMaterial)
        dash.position.x = (i - LANE_COUNT / 2) * LANE_WIDTH
        dash.position.y = 0.04
        dash.position.z = z
        this.scene.add(dash)
      }
    }

    for (let z = -5; z > -200; z -= 20) {
      const gridGeometry = new THREE.BoxGeometry(10, 0.02, 0.05)
      const gridMaterial = new THREE.MeshStandardMaterial({
        color: 0x4444aa,
        emissive: 0x333388,
        emissiveIntensity: 0.3
      })
      const grid = new THREE.Mesh(gridGeometry, gridMaterial)
      grid.position.z = z
      grid.position.y = 0.01
      this.scene.add(grid)
    }
  }

  private createParticles() {
    const starCount = 5000
    const positions = new Float32Array(starCount * 3)
    const colors = new Float32Array(starCount * 3)
    const sizes = new Float32Array(starCount)

    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3
      const radius = 150 + Math.random() * 100
      const theta = Math.random() * Math.PI * 2
      const phi = Math.random() * Math.PI
      
      positions[i3] = radius * Math.sin(phi) * Math.cos(theta)
      positions[i3 + 1] = radius * Math.cos(phi)
      positions[i3 + 2] = radius * Math.sin(phi) * Math.sin(theta) - 80

      const color = new THREE.Color()
      const starType = Math.random()
      if (starType < 0.6) {
        color.setHSL(0.6 + Math.random() * 0.1, 0.5, 0.8 + Math.random() * 0.2)
      } else if (starType < 0.85) {
        color.setHSL(0.05 + Math.random() * 0.05, 0.5, 0.8)
      } else {
        color.setHSL(0.75 + Math.random() * 0.05, 0.7, 0.7)
      }
      colors[i3] = color.r
      colors[i3 + 1] = color.g
      colors[i3 + 2] = color.b

      sizes[i] = 0.2 + Math.random() * 0.6
    }

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))

    const material = new THREE.PointsMaterial({
      size: 0.4,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      sizeAttenuation: true
    })

    this.particles = new THREE.Points(geometry, material)
    this.scene.add(this.particles)

    const nebulaGeometry = new THREE.BufferGeometry()
    const nebulaCount = 500
    const nebulaPositions = new Float32Array(nebulaCount * 3)
    const nebulaColors = new Float32Array(nebulaCount * 3)

    for (let i = 0; i < nebulaCount; i++) {
      const i3 = i * 3
      nebulaPositions[i3] = (Math.random() - 0.5) * 150
      nebulaPositions[i3 + 1] = 20 + Math.random() * 50
      nebulaPositions[i3 + 2] = (Math.random() - 0.5) * 200 - 100

      const color = new THREE.Color()
      color.setHSL(0.7 + Math.random() * 0.15, 0.8, 0.5)
      nebulaColors[i3] = color.r
      nebulaColors[i3 + 1] = color.g
      nebulaColors[i3 + 2] = color.b
    }

    nebulaGeometry.setAttribute('position', new THREE.BufferAttribute(nebulaPositions, 3))
    nebulaGeometry.setAttribute('color', new THREE.BufferAttribute(nebulaColors, 3))

    const nebulaMaterial = new THREE.PointsMaterial({
      size: 3,
      vertexColors: true,
      transparent: true,
      opacity: 0.15,
      sizeAttenuation: true
    })

    const nebula = new THREE.Points(nebulaGeometry, nebulaMaterial)
    this.scene.add(nebula)
  }

  private createPlayer() {
    const playerGroup = new THREE.Group()

    const bodyGeometry = new THREE.CapsuleGeometry(0.35, 0.6, 8, 16)
    this.playerMaterial = new THREE.MeshStandardMaterial({
      color: 0x00d4ff,
      emissive: 0x00d4ff,
      emissiveIntensity: 0.4,
      roughness: 0.15,
      metalness: 0.9
    })
    const body = new THREE.Mesh(bodyGeometry, this.playerMaterial)
    body.rotation.x = Math.PI / 2
    body.position.y = 0.8
    playerGroup.add(body)

    const cockpitGeometry = new THREE.SphereGeometry(0.25, 16, 16)
    const cockpitMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xaaddff,
      emissiveIntensity: 0.8,
      transparent: true,
      opacity: 0.8,
      roughness: 0.05,
      metalness: 1
    })
    const cockpit = new THREE.Mesh(cockpitGeometry, cockpitMaterial)
    cockpit.position.y = 1.0
    cockpit.position.z = 0.15
    playerGroup.add(cockpit)

    const wingGeometry = new THREE.BoxGeometry(1.8, 0.05, 0.5)
    const wingMaterial = new THREE.MeshStandardMaterial({
      color: 0x0088cc,
      emissive: 0x0066aa,
      emissiveIntensity: 0.2,
      roughness: 0.2,
      metalness: 0.9
    })
    const wings = new THREE.Mesh(wingGeometry, wingMaterial)
    wings.position.y = 0.55
    wings.position.z = 0.1
    playerGroup.add(wings)

    for (let i = -1; i <= 1; i++) {
      const flameGeometry = new THREE.ConeGeometry(0.12, 0.8, 8)
      const flameMaterial = new THREE.MeshBasicMaterial({
        color: 0xff6600,
        transparent: true,
        opacity: 0.85
      })
      const flame = new THREE.Mesh(flameGeometry, flameMaterial)
      flame.rotation.x = Math.PI
      flame.position.x = i * 0.3
      flame.position.y = 0.45
      flame.position.z = 0.7
      playerGroup.add(flame)
      this.engineFlames.push(flame)
    }

    const tailGeometry = new THREE.BoxGeometry(0.05, 0.4, 0.25)
    const tail = new THREE.Mesh(tailGeometry, wingMaterial)
    tail.position.y = 0.85
    tail.position.z = 0.25
    playerGroup.add(tail)

    const glowGeometry = new THREE.SphereGeometry(1.2, 32, 32)
    const glowMaterial = new THREE.MeshBasicMaterial({
      color: 0x00d4ff,
      transparent: true,
      opacity: 0.1
    })
    const glow = new THREE.Mesh(glowGeometry, glowMaterial)
    glow.position.y = 0.8
    playerGroup.add(glow)

    this.player = playerGroup
    this.player.position.z = 2
    this.player.castShadow = true
    this.scene.add(this.player)

    const trailLength = 50
    this.trailPositions = new Float32Array(trailLength * 3)
    const trailGeometry = new THREE.BufferGeometry()
    trailGeometry.setAttribute('position', new THREE.BufferAttribute(this.trailPositions, 3))
    const trailColors = new Float32Array(trailLength * 3)
    for (let i = 0; i < trailLength; i++) {
      const alpha = 1 - i / trailLength
      trailColors[i * 3] = 0
      trailColors[i * 3 + 1] = alpha * 0.8 + 0.2
      trailColors[i * 3 + 2] = alpha
    }
    trailGeometry.setAttribute('color', new THREE.BufferAttribute(trailColors, 3))
    
    const trailMaterial = new THREE.PointsMaterial({
      size: 0.15,
      vertexColors: true,
      transparent: true,
      opacity: 0.6
    })
    this.trail = new THREE.Points(trailGeometry, trailMaterial)
    this.scene.add(this.trail)
  }

  private spawnObstacle() {
    const lane = Math.floor(Math.random() * LANE_COUNT)
    const obstacleGroup = new THREE.Group()

    const coreGeometry = new THREE.OctahedronGeometry(0.6, 0)
    const coreMaterial = new THREE.MeshStandardMaterial({
      color: 0xff2d40,
      emissive: 0xff1020,
      emissiveIntensity: 0.6,
      roughness: 0.1,
      metalness: 0.9
    })
    const core = new THREE.Mesh(coreGeometry, coreMaterial)
    core.scale.set(1, 1.3, 1)
    obstacleGroup.add(core)

    const spikeGeometry = new THREE.ConeGeometry(0.15, 0.6, 6)
    const spikeMaterial = new THREE.MeshStandardMaterial({
      color: 0xff5566,
      emissive: 0xff3344,
      emissiveIntensity: 0.4,
      roughness: 0.2,
      metalness: 0.8
    })

    const spikePositions = [
      [0, 1, 0, 0, 0, 0],
      [0, -1, 0, Math.PI, 0, 0],
      [1, 0, 0, 0, 0, -Math.PI / 2],
      [-1, 0, 0, 0, 0, Math.PI / 2],
      [0, 0, 1, Math.PI / 2, 0, 0],
      [0, 0, -1, -Math.PI / 2, 0, 0]
    ]

    for (const pos of spikePositions) {
      const spike = new THREE.Mesh(spikeGeometry, spikeMaterial)
      spike.position.set(pos[0] * 0.5, pos[1] * 0.65, pos[2] * 0.5)
      spike.rotation.set(pos[3], pos[4], pos[5])
      obstacleGroup.add(spike)
    }

    const glowGeometry = new THREE.OctahedronGeometry(0.9, 0)
    const glowMaterial = new THREE.MeshBasicMaterial({
      color: 0xff2d40,
      transparent: true,
      opacity: 0.15
    })
    const glow = new THREE.Mesh(glowGeometry, glowMaterial)
    obstacleGroup.add(glow)

    obstacleGroup.position.x = (lane - 2) * LANE_WIDTH
    obstacleGroup.position.y = 0.7
    obstacleGroup.position.z = -100
    obstacleGroup.castShadow = true
    this.scene.add(obstacleGroup)

    const baseSpeed = 30 + this.gameState.level * 5
    this.obstacles.push({
      mesh: obstacleGroup,
      speed: baseSpeed + (Math.random() - 0.5) * 10
    })
  }

  private updatePlayer(delta: number) {
    const moveSpeed = 8

    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) {
      this.targetLane = Math.max(0, this.targetLane - 1)
      this.keys.delete('ArrowLeft')
      this.keys.delete('KeyA')
    }
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) {
      this.targetLane = Math.min(LANE_COUNT - 1, this.targetLane + 1)
      this.keys.delete('ArrowRight')
      this.keys.delete('KeyD')
    }

    const targetX = (this.targetLane - 2) * LANE_WIDTH
    this.player.position.x += (targetX - this.player.position.x) * moveSpeed * delta

    if (!this.settings.reduceEffects) {
      this.player.rotation.z = (targetX - this.player.position.x) * 0.25
      this.player.rotation.x = Math.abs(targetX - this.player.position.x) * 0.05
    }
  }

  private updateObstacles(delta: number) {
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obstacle = this.obstacles[i]
      obstacle.mesh.position.z += obstacle.speed * delta
      obstacle.mesh.rotation.y += delta * 2
      obstacle.mesh.rotation.x += delta

      if (obstacle.mesh.position.z > 10) {
        this.scene.remove(obstacle.mesh)
        this.obstacles.splice(i, 1)
        this.gameState.score += 10
      }
    }
  }

  private checkCollision() {
    if (this.gameState.isInvincible) return

    const playerRadius = 0.5
    const obstacleRadius = 0.6

    for (const obstacle of this.obstacles) {
      const dx = this.player.position.x - obstacle.mesh.position.x
      const dz = this.player.position.z - obstacle.mesh.position.z
      const distance = Math.sqrt(dx * dx + dz * dz)

      if (distance < playerRadius + obstacleRadius) {
        this.onHit()
        return
      }
    }
  }

  private onHit() {
    this.gameState.lives--
    this.gameState.isInvincible = true
    this.gameState.invincibleTimer = INVINCIBLE_DURATION

    if (this.settings.showHitIndicator) {
      const hitIndicator = document.getElementById('hit-indicator')!
      hitIndicator.classList.remove('hidden')
      setTimeout(() => hitIndicator.classList.add('hidden'), 300)
    }

    this.updateHUD()

    if (this.gameState.lives <= 0) {
      this.gameOver()
    }
  }

  private updateInvincibility(delta: number) {
    if (this.gameState.isInvincible) {
      this.gameState.invincibleTimer -= delta
      
      const flash = Math.sin(this.gameState.invincibleTimer * 20) > 0
      const body = (this.player as unknown as THREE.Group).children[0] as THREE.Mesh
      const material = body.material as THREE.MeshStandardMaterial
      material.emissiveIntensity = flash ? 1.8 : 0.4

      if (this.gameState.invincibleTimer <= 0) {
        this.gameState.isInvincible = false
        material.emissiveIntensity = 0.4
      }
    }
  }

  private updateDifficulty() {
    const newLevel = Math.floor(this.gameState.time / 10) + 1
    if (newLevel !== this.gameState.level) {
      this.gameState.level = newLevel
    }
  }

  private updateHUD() {
    document.getElementById('score')!.textContent = this.gameState.score.toString()
    document.getElementById('time')!.textContent = this.gameState.time.toFixed(1) + 's'
    document.getElementById('level')!.textContent = this.gameState.level.toString()

    const livesContainer = document.getElementById('lives')!
    livesContainer.innerHTML = ''
    for (let i = 0; i < MAX_LIVES; i++) {
      const heart = document.createElement('span')
      heart.className = 'heart' + (i >= this.gameState.lives ? ' lost' : '')
      heart.textContent = '❤️'
      livesContainer.appendChild(heart)
    }
  }

  private setupEventListeners() {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code)

      if (e.code === 'Space') {
        e.preventDefault()
        if (this.gameState.isPlaying) {
          this.togglePause()
        }
      }

      if (e.code === 'KeyR' && this.gameState.isPlaying) {
        this.restartGame()
      }
    })

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code)
    })

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight
      this.camera.updateProjectionMatrix()
      this.renderer.setSize(window.innerWidth, window.innerHeight)
    })

    document.getElementById('start-btn')!.addEventListener('click', () => this.startGame())
    document.getElementById('settings-btn')!.addEventListener('click', () => this.showSettings())
    document.getElementById('pause-settings-btn')!.addEventListener('click', () => this.showSettings())
    document.getElementById('resume-btn')!.addEventListener('click', () => this.resumeGame())
    document.getElementById('restart-btn')!.addEventListener('click', () => this.restartGame())
    document.getElementById('back-to-title-btn')!.addEventListener('click', () => this.backToTitle())
    document.getElementById('play-again-btn')!.addEventListener('click', () => this.restartGame())
    document.getElementById('back-to-title-2-btn')!.addEventListener('click', () => this.backToTitle())
    document.getElementById('close-settings-btn')!.addEventListener('click', () => this.closeSettings())
  }

  private startGame() {
    this.resetGameState()
    this.gameState.isPlaying = true
    
    document.getElementById('start-screen')!.classList.add('hidden')
    document.getElementById('hud')!.classList.remove('hidden')
    document.getElementById('controls-hint')!.classList.remove('hidden')
    
    this.updateHUD()
  }

  private resetGameState() {
    this.gameState = {
      score: 0,
      lives: MAX_LIVES,
      time: 0,
      level: 1,
      isPlaying: false,
      isPaused: false,
      isInvincible: false,
      invincibleTimer: 0
    }

    this.targetLane = 2
    this.player.position.x = 0

    for (const obstacle of this.obstacles) {
      this.scene.remove(obstacle.mesh)
    }
    this.obstacles = []
    this.lastObstacleTime = 0
  }

  private togglePause() {
    this.gameState.isPaused = !this.gameState.isPaused
    
    if (this.gameState.isPaused) {
      document.getElementById('pause-screen')!.classList.remove('hidden')
    } else {
      document.getElementById('pause-screen')!.classList.add('hidden')
    }
  }

  private resumeGame() {
    this.gameState.isPaused = false
    document.getElementById('pause-screen')!.classList.add('hidden')
  }

  private restartGame() {
    document.getElementById('pause-screen')!.classList.add('hidden')
    document.getElementById('gameover-screen')!.classList.add('hidden')
    this.startGame()
  }

  private backToTitle() {
    this.gameState.isPlaying = false
    this.gameState.isPaused = false
    
    document.getElementById('pause-screen')!.classList.add('hidden')
    document.getElementById('gameover-screen')!.classList.add('hidden')
    document.getElementById('hud')!.classList.add('hidden')
    document.getElementById('controls-hint')!.classList.add('hidden')
    document.getElementById('start-screen')!.classList.remove('hidden')
    
    for (const obstacle of this.obstacles) {
      this.scene.remove(obstacle.mesh)
    }
    this.obstacles = []
  }

  private gameOver() {
    this.gameState.isPlaying = false

    document.getElementById('final-score')!.textContent = this.gameState.score.toString()
    document.getElementById('final-time')!.textContent = this.gameState.time.toFixed(1) + 's'
    document.getElementById('final-level')!.textContent = this.gameState.level.toString()
    
    document.getElementById('hud')!.classList.add('hidden')
    document.getElementById('controls-hint')!.classList.add('hidden')
    document.getElementById('gameover-screen')!.classList.remove('hidden')
  }

  private showSettings() {
    document.getElementById('settings-screen')!.classList.remove('hidden')
  }

  private closeSettings() {
    this.settings.reduceEffects = (document.getElementById('reduce-effects') as HTMLInputElement).checked
    this.settings.showHitIndicator = (document.getElementById('show-hit') as HTMLInputElement).checked
    this.saveSettings()
    document.getElementById('settings-screen')!.classList.add('hidden')
  }

  private animate() {
    requestAnimationFrame(() => this.animate())

    const delta = Math.min(this.clock.getDelta(), 0.1)
    const time = this.clock.getElapsedTime()

    if (!this.settings.reduceEffects) {
      this.particles.rotation.y += delta * 0.015
    }

    for (let i = 0; i < this.engineFlames.length; i++) {
      const flame = this.engineFlames[i]
      const pulse = 0.8 + Math.sin(time * 20 + i) * 0.2
      flame.scale.set(1, pulse, 1)
      const material = flame.material as THREE.MeshBasicMaterial
      material.opacity = 0.7 + Math.sin(time * 15 + i * 2) * 0.2
    }

    if (this.gameState.isPlaying && !this.gameState.isPaused) {
      this.trailIndex = (this.trailIndex + 1) % 50
      this.trailPositions[this.trailIndex * 3] = this.player.position.x
      this.trailPositions[this.trailIndex * 3 + 1] = this.player.position.y - 0.3
      this.trailPositions[this.trailIndex * 3 + 2] = this.player.position.z + 0.5
      const positionAttribute = this.trail.geometry.getAttribute('position') as THREE.BufferAttribute
      positionAttribute.needsUpdate = true
    }

    for (const obstacle of this.obstacles) {
      obstacle.mesh.rotation.y += delta * 3
      obstacle.mesh.rotation.x += delta * 2
      const pulse = 1 + Math.sin(time * 4 + obstacle.mesh.position.z * 0.1) * 0.05
      obstacle.mesh.scale.setScalar(pulse)
    }

    if (this.gameState.isPlaying && !this.gameState.isPaused) {
      this.gameState.time += delta
      this.gameState.score += Math.floor(delta * 10)

      this.updatePlayer(delta)
      this.updateObstacles(delta)
      this.checkCollision()
      this.updateInvincibility(delta)
      this.updateDifficulty()

      const spawnInterval = Math.max(0.3, 1.2 - this.gameState.level * 0.1)
      this.lastObstacleTime += delta
      if (this.lastObstacleTime > spawnInterval) {
        this.spawnObstacle()
        this.lastObstacleTime = 0
      }

      if (!this.settings.reduceEffects) {
        this.camera.position.y = 7 + Math.sin(this.gameState.time * 1.5) * 0.15
      }

      this.updateHUD()
    }

    this.renderer.render(this.scene, this.camera)
  }
}

new Game()
