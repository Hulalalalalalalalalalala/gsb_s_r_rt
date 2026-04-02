import * as THREE from 'three';

interface GameState {
  score: number;
  lives: number;
  time: number;
  wave: number;
  isPlaying: boolean;
  isPaused: boolean;
  isInvincible: boolean;
  invincibleTimer: number;
}

interface Settings {
  reduceEffects: boolean;
  showHitHint: boolean;
}

const settingsKey = 'dodgeGameSettings';
const LANE_COUNT = 5;
const LANE_WIDTH = 1.6;

class DodgeGame {
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private player!: THREE.Group;
  private playerCore!: THREE.Mesh;
  private playerMaterial!: THREE.MeshStandardMaterial;
  private obstacles: THREE.Group[] = [];
  private particles!: THREE.Points;
  private keys: { [key: string]: boolean } = {};
  private state: GameState;
  private settings: Settings;
  private lastObstacleTime: number = 0;
  private obstacleInterval: number = 1600;
  private obstacleSpeed: number = 0.22;
  private playerLane: number = 2;
  private targetPlayerX: number = 0;
  private startTime: number = 0;
  private clock: THREE.Clock;
  private canMove: boolean = true;
  private trackLines: THREE.LineSegments[] = [];
  
  constructor() {
    this.clock = new THREE.Clock();
    this.state = {
      score: 0,
      lives: 3,
      time: 0,
      wave: 1,
      isPlaying: false,
      isPaused: false,
      isInvincible: false,
      invincibleTimer: 0
    };
    
    this.settings = this.loadSettings();
    
    this.initThree();
    this.initUI();
    this.initControls();
    this.animate();
  }
  
  private loadSettings(): Settings {
    const saved = localStorage.getItem(settingsKey);
    if (saved) {
      return JSON.parse(saved);
    }
    return {
      reduceEffects: false,
      showHitHint: true
    };
  }
  
  private saveSettings(): void {
    localStorage.setItem(settingsKey, JSON.stringify(this.settings));
  }
  
  private initThree(): void {
    const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0a1a);
    this.scene.fog = new THREE.FogExp2(0x0a0a1a, 0.022);
    
    this.camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 500);
    this.camera.position.set(0, 5.5, 9);
    this.camera.lookAt(0, 1.2, -18);
    
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    
    const ambientLight = new THREE.AmbientLight(0x3a3a5a, 0.7);
    this.scene.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.4);
    directionalLight.position.set(10, 18, 12);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    directionalLight.shadow.camera.near = 0.5;
    directionalLight.shadow.camera.far = 100;
    directionalLight.shadow.camera.left = -20;
    directionalLight.shadow.camera.right = 20;
    directionalLight.shadow.camera.top = 20;
    directionalLight.shadow.camera.bottom = -20;
    this.scene.add(directionalLight);
    
    const pointLight1 = new THREE.PointLight(0x4facfe, 1.0, 50);
    pointLight1.position.set(-6, 10, -15);
    this.scene.add(pointLight1);
    
    const pointLight2 = new THREE.PointLight(0xff6b9d, 0.8, 45);
    pointLight2.position.set(6, 8, -25);
    this.scene.add(pointLight2);
    
    this.createGround();
    this.createTrack();
    this.createPlayer();
    this.createParticles();
    
    window.addEventListener('resize', () => this.onWindowResize());
  }
  
  private createGround(): void {
    const groundGeometry = new THREE.PlaneGeometry(70, 220);
    const groundMaterial = new THREE.MeshStandardMaterial({ 
      color: 0x0d0d1a,
      roughness: 0.95,
      metalness: 0.05
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.z = -60;
    ground.receiveShadow = true;
    this.scene.add(ground);
    
    const gridHelper = new THREE.GridHelper(70, 70, 0x1a1a3a, 0x0f0f1f);
    gridHelper.position.z = -60;
    gridHelper.position.y = 0.01;
    this.scene.add(gridHelper);
  }
  
  private createTrack(): void {
    const trackWidth = LANE_COUNT * LANE_WIDTH + 1.5;
    const trackGeometry = new THREE.PlaneGeometry(trackWidth, 180);
    const trackMaterial = new THREE.MeshStandardMaterial({ 
      color: 0x121228,
      roughness: 0.75,
      metalness: 0.25
    });
    const track = new THREE.Mesh(trackGeometry, trackMaterial);
    track.rotation.x = -Math.PI / 2;
    track.position.z = -50;
    track.receiveShadow = true;
    this.scene.add(track);
    
    const edgeGeometry = new THREE.BoxGeometry(trackWidth, 0.35, 180);
    const edgeMaterial = new THREE.MeshStandardMaterial({ 
      color: 0x2a2a5a,
      metalness: 0.6,
      roughness: 0.35
    });
    const leftEdge = new THREE.Mesh(edgeGeometry, edgeMaterial);
    leftEdge.position.set(-trackWidth/2 - 0.175, 0.175, -50);
    leftEdge.castShadow = true;
    leftEdge.receiveShadow = true;
    this.scene.add(leftEdge);
    
    const rightEdge = leftEdge.clone();
    rightEdge.position.x = trackWidth/2 + 0.175;
    this.scene.add(rightEdge);
    
    const lineMaterial = new THREE.LineBasicMaterial({ 
      color: 0x4facfe, 
      transparent: true, 
      opacity: 0.6
    });
    
    for (let i = 1; i < LANE_COUNT; i++) {
      const x = (i - LANE_COUNT/2) * LANE_WIDTH + LANE_WIDTH/2;
      const lineGeometry = new THREE.BufferGeometry();
      const linePositions = [];
      for (let z = -135; z < 40; z += 2.5) {
        linePositions.push(x, 0.02, z);
        linePositions.push(x, 0.02, z + 1.2);
      }
      lineGeometry.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
      const line = new THREE.LineSegments(lineGeometry, lineMaterial);
      this.scene.add(line);
      this.trackLines.push(line);
    }
  }
  
  private createPlayer(): void {
    this.player = new THREE.Group();
    
    const coreGeometry = new THREE.CapsuleGeometry(0.32, 0.55, 10, 20);
    this.playerMaterial = new THREE.MeshStandardMaterial({ 
      color: 0x4facfe,
      metalness: 0.8,
      roughness: 0.15,
      emissive: 0x0a1a2a,
      emissiveIntensity: 0.5
    });
    this.playerCore = new THREE.Mesh(coreGeometry, this.playerMaterial);
    this.playerCore.castShadow = true;
    this.player.add(this.playerCore);
    
    const ringGeometry = new THREE.TorusGeometry(0.55, 0.05, 10, 40);
    const ringMaterial = new THREE.MeshStandardMaterial({ 
      color: 0x4facfe,
      metalness: 0.95,
      roughness: 0.08,
      emissive: 0x4facfe,
      emissiveIntensity: 0.4
    });
    const ring1 = new THREE.Mesh(ringGeometry, ringMaterial);
    ring1.rotation.x = Math.PI / 2;
    ring1.position.y = 0.35;
    this.player.add(ring1);
    
    const ring2 = ring1.clone();
    ring2.position.y = -0.25;
    this.player.add(ring2);
    
    const glowGeometry = new THREE.SphereGeometry(0.75, 20, 20);
    const glowMaterial = new THREE.MeshBasicMaterial({
      color: 0x4facfe,
      transparent: true,
      opacity: 0.12
    });
    const glow = new THREE.Mesh(glowGeometry, glowMaterial);
    this.player.add(glow);
    
    this.player.position.set(0, 0.85, 0);
    this.targetPlayerX = 0;
    this.playerLane = 2;
    this.scene.add(this.player);
  }
  
  private createParticles(): void {
    const particleCount = 2000;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const sizes = new Float32Array(particleCount);
    
    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      positions[i3] = (Math.random() - 0.5) * 100;
      positions[i3 + 1] = Math.random() * 50 + 4;
      positions[i3 + 2] = (Math.random() - 0.5) * 180 - 60;
      
      const color = new THREE.Color();
      const hue = Math.random() * 0.35 + 0.5;
      color.setHSL(hue, 0.85, 0.75);
      colors[i3] = color.r;
      colors[i3 + 1] = color.g;
      colors[i3 + 2] = color.b;
      
      sizes[i] = Math.random() * 0.25 + 0.06;
    }
    
    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particleGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    particleGeometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    
    const particleMaterial = new THREE.PointsMaterial({
      size: 0.18,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending
    });
    
    this.particles = new THREE.Points(particleGeometry, particleMaterial);
    this.scene.add(this.particles);
  }
  
  private initUI(): void {
    document.getElementById('start-btn')?.addEventListener('click', () => this.startGame());
    document.getElementById('resume-btn')?.addEventListener('click', () => this.resumeGame());
    document.getElementById('restart-pause-btn')?.addEventListener('click', () => this.restartGame());
    document.getElementById('retry-btn')?.addEventListener('click', () => this.restartGame());
    document.getElementById('menu-btn')?.addEventListener('click', () => this.showStartScreen());
    document.getElementById('settings-toggle')?.addEventListener('click', () => this.toggleSettings());
    document.getElementById('close-settings-btn')?.addEventListener('click', () => this.toggleSettings());
    
    const reduceEffectsCheckbox = document.getElementById('reduce-effects') as HTMLInputElement;
    const showHitHintCheckbox = document.getElementById('show-hit-hint') as HTMLInputElement;
    
    reduceEffectsCheckbox.checked = this.settings.reduceEffects;
    showHitHintCheckbox.checked = this.settings.showHitHint;
    
    reduceEffectsCheckbox.addEventListener('change', (e) => {
      this.settings.reduceEffects = (e.target as HTMLInputElement).checked;
      this.saveSettings();
    });
    
    showHitHintCheckbox.addEventListener('change', (e) => {
      this.settings.showHitHint = (e.target as HTMLInputElement).checked;
      this.saveSettings();
    });
  }
  
  private initControls(): void {
    document.addEventListener('keydown', (e) => {
      if (this.keys[e.code]) return;
      this.keys[e.code] = true;
      
      if (e.code === 'Space') {
        e.preventDefault();
        if (this.state.isPlaying) {
          if (this.state.isPaused) {
            this.resumeGame();
          } else {
            this.pauseGame();
          }
        }
      }
      
      if (e.code === 'KeyR') {
        if (this.state.isPlaying) {
          this.restartGame();
        }
      }
    });
    
    document.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });
  }
  
  private startGame(): void {
    this.resetGame();
    this.state.isPlaying = true;
    this.startTime = Date.now();
    this.clock.start();
    
    document.getElementById('start-screen')?.classList.add('hidden');
  }
  
  private resetGame(): void {
    this.state = {
      score: 0,
      lives: 3,
      time: 0,
      wave: 1,
      isPlaying: false,
      isPaused: false,
      isInvincible: false,
      invincibleTimer: 0
    };
    
    this.playerLane = 2;
    this.targetPlayerX = 0;
    this.player.position.x = 0;
    this.canMove = true;
    this.obstacleInterval = 1600;
    this.obstacleSpeed = 0.22;
    this.lastObstacleTime = 0;
    
    this.obstacles.forEach(obstacle => this.scene.remove(obstacle));
    this.obstacles = [];
    
    this.playerMaterial.emissive.setHex(0x0a1a2a);
    this.playerMaterial.opacity = 1;
    
    this.updateHUD();
  }
  
  private pauseGame(): void {
    this.state.isPaused = true;
    document.getElementById('pause-screen')?.classList.remove('hidden');
  }
  
  private resumeGame(): void {
    this.state.isPaused = false;
    this.startTime = Date.now() - this.state.time * 1000;
    document.getElementById('pause-screen')?.classList.add('hidden');
  }
  
  private restartGame(): void {
    document.getElementById('pause-screen')?.classList.add('hidden');
    document.getElementById('gameover-screen')?.classList.add('hidden');
    this.startGame();
  }
  
  private showStartScreen(): void {
    this.state.isPlaying = false;
    document.getElementById('gameover-screen')?.classList.add('hidden');
    document.getElementById('start-screen')?.classList.remove('hidden');
  }
  
  private gameOver(): void {
    this.state.isPlaying = false;
    
    document.getElementById('final-score')!.textContent = this.state.score.toString();
    document.getElementById('final-time')!.textContent = this.formatTime(this.state.time);
    document.getElementById('final-wave')!.textContent = this.state.wave.toString();
    
    document.getElementById('gameover-screen')?.classList.remove('hidden');
  }
  
  private toggleSettings(): void {
    const settingsScreen = document.getElementById('settings-screen');
    settingsScreen?.classList.toggle('hidden');
  }
  
  private getLaneX(lane: number): number {
    return (lane - (LANE_COUNT - 1) / 2) * LANE_WIDTH;
  }
  
  private spawnObstacle(): void {
    const lane = Math.floor(Math.random() * LANE_COUNT);
    const x = this.getLaneX(lane);
    
    const obstacle = new THREE.Group();
    
    const types = ['octahedron', 'icosahedron', 'torus'];
    const type = types[Math.floor(Math.random() * types.length)];
    
    let coreGeometry;
    if (type === 'octahedron') {
      coreGeometry = new THREE.OctahedronGeometry(0.55, 0);
    } else if (type === 'icosahedron') {
      coreGeometry = new THREE.IcosahedronGeometry(0.48, 0);
    } else {
      coreGeometry = new THREE.TorusKnotGeometry(0.38, 0.13, 40, 10);
    }
    
    const coreMaterial = new THREE.MeshStandardMaterial({ 
      color: 0xff4466,
      metalness: 0.7,
      roughness: 0.25,
      emissive: 0x330011,
      emissiveIntensity: 0.6
    });
    const core = new THREE.Mesh(coreGeometry, coreMaterial);
    core.castShadow = true;
    obstacle.add(core);
    
    const spikeCount = 8;
    for (let i = 0; i < spikeCount; i++) {
      const spikeGeometry = new THREE.ConeGeometry(0.13, 0.45, 5);
      const spikeMaterial = new THREE.MeshStandardMaterial({
        color: 0xff6688,
        metalness: 0.75,
        roughness: 0.2
      });
      const spike = new THREE.Mesh(spikeGeometry, spikeMaterial);
      const angle = (i / spikeCount) * Math.PI * 2;
      spike.position.set(Math.cos(angle) * 0.52, 0, Math.sin(angle) * 0.52);
      spike.rotation.z = -angle + Math.PI / 2;
      spike.castShadow = true;
      obstacle.add(spike);
    }
    
    const ringGeometry = new THREE.TorusGeometry(0.75, 0.06, 10, 40);
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 0xff4466,
      transparent: true,
      opacity: 0.55
    });
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.rotation.x = Math.PI / 2;
    obstacle.add(ring);
    
    obstacle.position.set(x, 0.75, -90);
    obstacle.userData = { lane, rotationSpeed: Math.random() * 2.5 - 1.25 };
    
    this.scene.add(obstacle);
    this.obstacles.push(obstacle);
  }
  
  private update(deltaTime: number): void {
    const dt = deltaTime / 1000;
    const time = this.clock.getElapsedTime();
    
    if (this.player) {
      this.player.rotation.y = time * 1.8;
      const bob = Math.sin(time * 3.5) * 0.12;
      this.player.position.y = 0.85 + bob;
    }
    
    if (!this.state.isPlaying || this.state.isPaused) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    
    const currentTime = Date.now();
    this.state.time = (currentTime - this.startTime) / 1000;
    this.state.score = Math.floor(this.state.time * 15);
    
    const newWave = Math.floor(this.state.time / 22) + 1;
    if (newWave !== this.state.wave) {
      this.state.wave = newWave;
      this.obstacleInterval = Math.max(350, 1600 - this.state.wave * 160);
      this.obstacleSpeed = Math.min(0.55, 0.22 + this.state.wave * 0.028);
    }
    
    if (this.canMove) {
      if (this.keys['ArrowLeft'] || this.keys['KeyA']) {
        if (this.playerLane > 0) {
          this.playerLane--;
          this.targetPlayerX = this.getLaneX(this.playerLane);
          this.canMove = false;
          setTimeout(() => { this.canMove = true; }, 120);
        }
      }
      if (this.keys['ArrowRight'] || this.keys['KeyD']) {
        if (this.playerLane < LANE_COUNT - 1) {
          this.playerLane++;
          this.targetPlayerX = this.getLaneX(this.playerLane);
          this.canMove = false;
          setTimeout(() => { this.canMove = true; }, 120);
        }
      }
    }
    
    const dx = this.targetPlayerX - this.player.position.x;
    const moveSpeed = 18;
    this.player.position.x += dx * Math.min(1, dt * moveSpeed);
    
    if (this.state.isInvincible) {
      this.state.invincibleTimer -= dt;
      if (this.state.invincibleTimer <= 0) {
        this.state.isInvincible = false;
        this.playerMaterial.emissive.setHex(0x0a1a2a);
        this.playerMaterial.opacity = 1;
        this.playerMaterial.emissiveIntensity = 0.5;
      } else {
        const flash = Math.sin(this.state.invincibleTimer * 35) > 0;
        this.playerMaterial.emissive.setHex(flash ? 0x4facfe : 0x0a1a2a);
        this.playerMaterial.opacity = flash ? 1 : 0.35;
        this.playerMaterial.emissiveIntensity = flash ? 1.8 : 0.5;
      }
    }
    
    if (currentTime - this.lastObstacleTime > this.obstacleInterval) {
      this.spawnObstacle();
      this.lastObstacleTime = currentTime;
      
      if (this.state.wave > 3 && Math.random() < 0.3) {
        setTimeout(() => {
          if (this.state.isPlaying && !this.state.isPaused) {
            this.spawnObstacle();
          }
        }, 200 + Math.random() * 300);
      }
    }
    
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obstacle = this.obstacles[i];
      obstacle.position.z += this.obstacleSpeed;
      obstacle.rotation.y += 0.04 * (obstacle.userData.rotationSpeed || 1);
      obstacle.rotation.x += 0.025;
      
      if (!this.state.isInvincible && obstacle.userData.lane === this.playerLane) {
        if (obstacle.position.z > -1.5 && obstacle.position.z < 2.0) {
          this.onHit();
        }
      }
      
      if (obstacle.position.z > 20) {
        this.scene.remove(obstacle);
        this.obstacles.splice(i, 1);
      }
    }
    
    if (!this.settings.reduceEffects) {
      this.particles.rotation.y += 0.0004;
      this.particles.rotation.x += 0.00015;
    }
    
    this.updateHUD();
  }
  
  private onHit(): void {
    this.state.lives--;
    this.state.isInvincible = true;
    this.state.invincibleTimer = 2.8;
    
    if (this.settings.showHitHint) {
      const hitIndicator = document.getElementById('hit-indicator');
      hitIndicator?.classList.remove('hidden');
      setTimeout(() => hitIndicator?.classList.add('hidden'), 400);
    }
    
    if (this.state.lives <= 0) {
      this.gameOver();
    }
  }
  
  private updateHUD(): void {
    document.getElementById('score')!.textContent = this.state.score.toString();
    document.getElementById('time')!.textContent = this.formatTime(this.state.time);
    document.getElementById('wave')!.textContent = this.state.wave.toString();
    
    let hearts = '';
    for (let i = 0; i < this.state.lives; i++) {
      hearts += '❤️';
    }
    for (let i = this.state.lives; i < 3; i++) {
      hearts += '🖤';
    }
    document.getElementById('lives')!.textContent = hearts;
  }
  
  private formatTime(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  
  private onWindowResize(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
  
  private animate(): void {
    requestAnimationFrame(() => this.animate());
    
    const delta = this.clock.getDelta() * 1000;
    this.update(delta);
    
    this.renderer.render(this.scene, this.camera);
  }
}

new DodgeGame();
