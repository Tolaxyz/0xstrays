const GAME_WIDTH = 960;
const GAME_HEIGHT = 600;

// CHARACTER AND PROJECTILE SIZES
const PLAYER_SIZE = 100;
const ZOMBIE_SIZE = 100;
const BULLET_SIZE = 40;

// RETRO COLOUR PALETTE
const COLORS = {
  background: 0x141310,
  backgroundBottom: 0x373024,
  gold: 0xe5b93f,
  cream: 0xe8ddc4,
  red: 0xc44b32,
  mint: 0x65d9b0,
  muted: 0xa99670,
};

// Bazooka muzzle position
const MUZZLE = {
  x: 0.94,
  y: 0.25,
};

const config = {
  type: Phaser.AUTO,
  parent: "game-container",
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: "#141310",

  render: {
    pixelArt: false,
    antialias: true,
    roundPixels: false,
  },

  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },

  physics: {
    default: "arcade",
    arcade: {
      debug: false,
    },
  },

  scene: {
    preload,
    create,
    update,
  },
};

new Phaser.Game(config);

// LOAD ASSETS
function preload() {
  this.load.image("player", "assets/player.png");
  this.load.image("bullet", "assets/bullet.png");
  this.load.image("zombie", "assets/zombie.png");
}

// CREATE GAME
function create() {
  const scene = this;

  this.score = 0;
  this.isGameOver = false;
  this.lastShot = -Infinity;
  this.fireDelay = 210;
  this.moveSpeed = 380;
  this.touchFire = false;
  this.touchTargetY = null;

  // RETRO BACKGROUND
  const background = this.add.graphics().setDepth(-10);

  background.fillGradientStyle(
    COLORS.background,
    COLORS.background,
    COLORS.backgroundBottom,
    COLORS.backgroundBottom,
  );

  background.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  // Grain texture
  for (let i = 0; i < 7500; i++) {
    background.fillStyle(
      i % 2 === 0 ? 0xffffff : 0x000000,
      Phaser.Math.FloatBetween(0.015, 0.065),
    );

    background.fillRect(
      Phaser.Math.Between(0, GAME_WIDTH),
      Phaser.Math.Between(0, GAME_HEIGHT),
      Phaser.Math.Between(1, 2),
      1,
    );
  }

  // Subtle vintage scanlines
  background.lineStyle(1, 0x000000, 0.07);

  for (let y = 0; y < GAME_HEIGHT; y += 5) {
    background.lineBetween(0, y, GAME_WIDTH, y);
  }

  // Floating ambient dust
  this.dust = [];

  for (let i = 0; i < 35; i++) {
    const particle = this.add.circle(
      Phaser.Math.Between(0, GAME_WIDTH),
      Phaser.Math.Between(100, GAME_HEIGHT - 40),
      Phaser.Math.FloatBetween(0.6, 1.8),
      COLORS.gold,
      Phaser.Math.FloatBetween(0.06, 0.2),
    );

    particle.setDepth(-5);
    particle.driftSpeed = Phaser.Math.Between(8, 25);

    this.dust.push(particle);
  }

  // PLAYER
  this.player = this.physics.add.sprite(165, GAME_HEIGHT / 2, "player");

  // Preserve original image proportions
  const source = this.player.texture.getSourceImage();
  const ratio = source.height / source.width;

  this.player.setDisplaySize(PLAYER_SIZE, PLAYER_SIZE * ratio);

  this.player.setDepth(5);
  this.player.setCollideWorldBounds(true);
  this.player.body.setAllowGravity(false);

  // Smaller collision box
  this.player.body.setSize(source.width * 0.43, source.height * 0.52);

  this.player.body.setOffset(source.width * 0.25, source.height * 0.3);

  // GAME GROUPS
  this.bullets = this.physics.add.group({
    defaultKey: "bullet",
    maxSize: 35,
  });

  this.zombies = this.physics.add.group({
    defaultKey: "zombie",
  });

  // KEYBOARD CONTROLS
  this.cursors = this.input.keyboard.createCursorKeys();

  this.fireKey = this.input.keyboard.addKey(
    Phaser.Input.Keyboard.KeyCodes.SPACE,
  );

  this.wKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);

  this.sKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S);

  // HEADER BACKGROUND
  this.add
    .rectangle(GAME_WIDTH / 2, 48, GAME_WIDTH, 96, 0x141310, 0.92)
    .setDepth(15);

  // HEADER DIVIDER
  this.add
    .rectangle(GAME_WIDTH / 2, 96, GAME_WIDTH - 48, 1, COLORS.gold, 0.25)
    .setDepth(20);

  // SMALL ARCADE LABEL
  this.add
    .text(24, 12, "S U R V I V A L  /  0 1", {
      fontFamily: "monospace",
      fontSize: "11px",
      color: "#a99670",
    })
    .setDepth(20);

  // GAME TITLE
  this.add
    .text(24, 28, "I'm the cat mama warned you about", {
      fontFamily: "Impact, Arial Black, sans-serif",
      fontSize: "27px",
      fontStyle: "bold",
      color: "#e8ddc4",
      letterSpacing: 2,
    })
    .setDepth(20);

  // SCOREBOARD
  this.scoreText = this.add
    .text(24, 62, "SCORE  0000", {
      fontFamily: "Courier New, monospace",
      fontSize: "22px",
      fontStyle: "bold",
      color: "#e5b93f",
    })
    .setDepth(20);

  // FOOTER
  this.add
    .rectangle(GAME_WIDTH / 2, GAME_HEIGHT - 19, GAME_WIDTH, 38, 0x141310, 0.9)
    .setDepth(15);

  this.add
    .rectangle(
      GAME_WIDTH / 2,
      GAME_HEIGHT - 38,
      GAME_WIDTH - 48,
      1,
      COLORS.gold,
      0.25,
    )
    .setDepth(20);

  // CONTROLS INFORMATION
  this.add
    .text(
      24,
      GAME_HEIGHT - 26,
      "W / S MOVE   |   SPACE FIRE   |   TOUCH DRAG / TAP",
      {
        fontFamily: "Courier New, monospace",
        fontSize: "13px",
        color: "#a99670",
      },
    )
    .setDepth(20);

  // RESTART BUTTON
  const restart = this.add.text(GAME_WIDTH - 24, 27, "↻ RESTART", {
    fontFamily: "Courier New, monospace",
    fontSize: "17px",
    fontStyle: "bold",
    color: "#141310",
    backgroundColor: "#e5b93f",
    padding: {
      x: 16,
      y: 10,
    },
  });

  restart.setOrigin(1, 0);
  restart.setDepth(50);

  restart.setInteractive({
    useHandCursor: true,
  });

  restart.on("pointerdown", (pointer, x, y, event) => {
    event.stopPropagation();
    scene.scene.restart();
  });

  restart.on("pointerover", () => {
    restart.setStyle({
      backgroundColor: "#e8ddc4",
    });
  });

  restart.on("pointerout", () => {
    restart.setStyle({
      backgroundColor: "#e5b93f",
    });
  });

  // TOUCH CONTROLS
  this.input.on("pointerdown", (pointer) => {
    if (scene.isGameOver) return;

    if (pointer.x > GAME_WIDTH * 0.55) {
      scene.touchFire = true;
      fire(scene, scene.time.now);
    } else {
      scene.touchTargetY = pointer.y;
    }
  });

  this.input.on("pointermove", (pointer) => {
    if (pointer.isDown && pointer.x <= GAME_WIDTH * 0.55) {
      scene.touchTargetY = pointer.y;
    }
  });

  this.input.on("pointerup", () => {
    scene.touchTargetY = null;
    scene.touchFire = false;
  });

  this.input.on("pointerupoutside", () => {
    scene.touchTargetY = null;
    scene.touchFire = false;
  });

  // BULLET COLLISION
  this.physics.add.overlap(this.bullets, this.zombies, (bullet, zombie) => {
    if (!bullet.active || !zombie.active) return;

    const x = zombie.x;
    const y = zombie.y;

    bullet.destroy();
    zombie.destroy();

    scene.score++;

    scene.scoreText.setText(`SCORE  ${String(scene.score).padStart(4, "0")}`);

    impact(scene, x, y);

    // Floating score effect
    const points = scene.add
      .text(x, y - 30, "+1", {
        fontFamily: "Courier New, monospace",
        fontSize: "24px",
        fontStyle: "bold",
        color: "#e5b93f",
      })
      .setOrigin(0.5)
      .setDepth(12);

    scene.tweens.add({
      targets: points,
      y: y - 75,
      alpha: 0,
      duration: 500,
      onComplete: () => points.destroy(),
    });
  });

  // PLAYER COLLISION
  this.physics.add.overlap(this.player, this.zombies, () => endGame(scene));

  // ZOMBIE SPAWNING
  this.spawnTimer = this.time.addEvent({
    delay: 1050,
    loop: true,

    callback: () => {
      if (scene.isGameOver) return;

      const zombie = scene.zombies.create(
        GAME_WIDTH + 90,
        GAME_HEIGHT / 2,
        "zombie",
      );

      const image = zombie.texture.getSourceImage();

      zombie.setDisplaySize(
        ZOMBIE_SIZE,
        ZOMBIE_SIZE * (image.height / image.width),
      );

      // Keep enemies inside playable area
      const halfHeight = zombie.displayHeight / 2;

      const minY = Math.min(96 + halfHeight, GAME_HEIGHT / 2);

      const maxY = Math.max(GAME_HEIGHT - 38 - halfHeight, GAME_HEIGHT / 2);

      zombie.setY(Phaser.Math.Between(Math.ceil(minY), Math.floor(maxY)));

      zombie.setVelocityX(
        -Phaser.Math.Between(155, 230) - Math.min(scene.score * 3, 130),
      );

      zombie.setDepth(3);
      zombie.body.setAllowGravity(false);

      zombie.body.setSize(image.width * 0.6, image.height * 0.75);

      zombie.body.setOffset(image.width * 0.2, image.height * 0.15);
    },
  });
}

// CALCULATE BAZOOKA MUZZLE
function muzzlePosition(player) {
  return {
    x: player.x + (MUZZLE.x - player.originX) * player.displayWidth,

    y: player.y + (MUZZLE.y - player.originY) * player.displayHeight,
  };
}

// SHOOT BULLET
function fire(scene, time) {
  if (scene.isGameOver) return;

  if (time - scene.lastShot < scene.fireDelay) {
    return;
  }

  const position = muzzlePosition(scene.player);

  const bullet = scene.bullets.get(position.x, position.y);

  if (!bullet) return;

  scene.lastShot = time;

  bullet.enableBody(true, position.x, position.y, true, true);

  bullet.setDisplaySize(BULLET_SIZE, 28);
  bullet.setVelocity(780, 0);
  bullet.setDepth(7);
  bullet.setTint(COLORS.mint);
  bullet.body.setAllowGravity(false);

  // Muzzle flash
  const flash = scene.add
    .circle(position.x + 9, position.y, 13, COLORS.mint, 0.95)
    .setDepth(8);

  scene.tweens.add({
    targets: flash,
    alpha: 0,
    scale: 2.4,
    duration: 110,
    onComplete: () => flash.destroy(),
  });

  // Golden sparks
  for (let i = 0; i < 4; i++) {
    const spark = scene.add
      .circle(position.x, position.y, Phaser.Math.Between(2, 4), COLORS.gold)
      .setDepth(8);

    scene.tweens.add({
      targets: spark,
      x: position.x + Phaser.Math.Between(15, 45),
      y: position.y + Phaser.Math.Between(-20, 20),
      alpha: 0,
      duration: 150,
      onComplete: () => spark.destroy(),
    });
  }

  scene.cameras.main.shake(45, 0.0011);
}

// ZOMBIE HIT EFFECT
function impact(scene, x, y) {
  for (let i = 0; i < 10; i++) {
    const particle = scene.add
      .circle(
        x,
        y,
        Phaser.Math.Between(2, 5),
        i % 2 === 0 ? COLORS.gold : COLORS.mint,
      )
      .setDepth(10);

    const angle = (Math.PI * 2 * i) / 10;

    scene.tweens.add({
      targets: particle,
      x: x + Math.cos(angle) * 42,
      y: y + Math.sin(angle) * 42,
      alpha: 0,
      scale: 0.2,
      duration: 300,
      onComplete: () => particle.destroy(),
    });
  }
}

// GAME OVER
function endGame(scene) {
  if (scene.isGameOver) return;

  scene.isGameOver = true;
  scene.physics.pause();
  scene.spawnTimer.remove();

  scene.player.setTint(COLORS.red);

  // Dark overlay
  scene.add
    .rectangle(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2,
      GAME_WIDTH,
      GAME_HEIGHT,
      0x141310,
      0.88,
    )
    .setDepth(40);

  // Decorative line
  scene.add
    .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 90, 180, 2, COLORS.gold)
    .setDepth(41);

  scene.add
    .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 115, "S U R V I V A L  E N D E D", {
      fontFamily: "monospace",
      fontSize: "13px",
      color: "#a99670",
    })
    .setOrigin(0.5)
    .setDepth(41);

  // Game over title
  scene.add
    .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 35, "CRACKED!", {
      fontFamily: "Impact, Arial Black, sans-serif",
      fontSize: "82px",
      fontStyle: "bold",
      color: "#c44b32",
      stroke: "#e8ddc4",
      strokeThickness: 2,
    })
    .setOrigin(0.5)
    .setDepth(41);

  // Final score
  scene.add
    .text(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 45,
      `FINAL SCORE  ${String(scene.score).padStart(4, "0")}`,
      {
        fontFamily: "Courier New, monospace",
        fontSize: "25px",
        fontStyle: "bold",
        color: "#e5b93f",
      },
    )
    .setOrigin(0.5)
    .setDepth(41);

  // Play again button
  const playAgain = scene.add
    .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 110, "PLAY AGAIN", {
      fontFamily: "Courier New, monospace",
      fontSize: "20px",
      fontStyle: "bold",
      color: "#141310",
      backgroundColor: "#e5b93f",
      padding: {
        x: 28,
        y: 13,
      },
    })
    .setOrigin(0.5)
    .setDepth(45);

  playAgain.setInteractive({
    useHandCursor: true,
  });

  playAgain.on("pointerdown", (pointer, x, y, event) => {
    event.stopPropagation();
    scene.scene.restart();
  });
}

// GAME UPDATE LOOP
function update(time, delta) {
  if (this.isGameOver) return;

  const seconds = Math.min(delta, 50) / 1000;

  // Player movement
  let direction =
    Number(this.cursors.down.isDown || this.sKey.isDown) -
    Number(this.cursors.up.isDown || this.wKey.isDown);

  // Touch movement
  if (this.touchTargetY != null) {
    const difference = this.touchTargetY - this.player.y;

    direction = Math.abs(difference) < 8 ? 0 : Math.sign(difference);
  }

  // Dynamic boundaries based on player size
  const halfHeight = this.player.displayHeight / 2;

  const topLimit = 96 + halfHeight;
  const bottomLimit = GAME_HEIGHT - 38 - halfHeight;

  this.player.y = Phaser.Math.Clamp(
    this.player.y + direction * this.moveSpeed * seconds,
    topLimit,
    bottomLimit,
  );

  // Shooting
  if (this.fireKey.isDown || this.touchFire) {
    fire(this, time);
  }

  // Animate ambient dust
  this.dust.forEach((particle) => {
    particle.x -= particle.driftSpeed * seconds;

    if (particle.x < -5) {
      particle.x = GAME_WIDTH + 5;
      particle.y = Phaser.Math.Between(100, GAME_HEIGHT - 40);
    }
  });

  // Remove off-screen bullets
  this.bullets
    .getChildren()
    .slice()
    .forEach((bullet) => {
      if (bullet.active && bullet.x > GAME_WIDTH + 80) {
        bullet.destroy();
      }
    });

  // Remove off-screen zombies
  this.zombies
    .getChildren()
    .slice()
    .forEach((zombie) => {
      if (zombie.active && zombie.x < -150) {
        zombie.destroy();
      }
    });
}
