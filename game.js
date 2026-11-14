const GAME_WIDTH = 960;
const GAME_HEIGHT = 600;

// Character display size
const PLAYER_SIZE = 190;

// Bazooka muzzle position relative to player image
// Adjust these if your player PNG is cropped differently.
const MUZZLE = {
  x: 0.88,
  y: 0.27,
};

const config = {
  type: Phaser.AUTO,
  parent: "game-container",
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: "#111827",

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

// LOAD GAME ASSETS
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
  this.moveSpeed = 330;
  this.touchFire = false;
  this.touchTargetY = null;

  // BACKGROUND
  const background = this.add.graphics().setDepth(-10);

  background.fillGradientStyle(0x111827, 0x111827, 0x192d43, 0x192d43);

  background.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  // Decorative particles
  for (let i = 0; i < 28; i++) {
    background.fillStyle(0x78cfff, 0.07);

    background.fillCircle(
      (i * 137) % GAME_WIDTH,
      (i * 97) % GAME_HEIGHT,
      (i % 3) + 1,
    );
  }

  // PLAYER
  this.player = this.physics.add.sprite(160, GAME_HEIGHT / 2, "player");

  this.player.setDisplaySize(PLAYER_SIZE, PLAYER_SIZE);

  this.player.setDepth(5);
  this.player.setCollideWorldBounds(true);

  // Smaller collision box than the artwork
  const source = this.player.texture.getSourceImage();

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

  // GAME TITLE
  this.add
    .text(24, 17, "REBELKINS / RESIST THE NORM", {
      fontFamily: "Arial, sans-serif",
      fontSize: "23px",
      fontStyle: "bold",
      color: "#ffffff",
    })
    .setDepth(20);

  // SCOREBOARD
  this.scoreText = this.add
    .text(24, 53, "SCORE  0000", {
      fontFamily: "Arial, sans-serif",
      fontSize: "22px",
      fontStyle: "bold",
      color: "#8aff52",
    })
    .setDepth(20);

  // CONTROLS INFORMATION
  this.add
    .text(
      24,
      GAME_HEIGHT - 28,
      "W / S or UP / DOWN to move | SPACE to fire | Touch: drag / tap",
      {
        fontFamily: "Arial, sans-serif",
        fontSize: "14px",
        color: "#a8bed3",
      },
    )
    .setDepth(20);

  // RESTART BUTTON
  const restart = this.add.text(GAME_WIDTH - 24, 22, "↻ RESTART", {
    fontFamily: "Arial, sans-serif",
    fontSize: "17px",
    fontStyle: "bold",
    color: "#ffffff",
    backgroundColor: "#30445b",
    padding: {
      x: 12,
      y: 9,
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
      backgroundColor: "#3b647e",
    });
  });

  restart.on("pointerout", () => {
    restart.setStyle({
      backgroundColor: "#30445b",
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

  // BULLET COLLISION WITH ZOMBIE
  this.physics.add.overlap(this.bullets, this.zombies, (bullet, zombie) => {
    if (!bullet.active || !zombie.active) return;

    const x = zombie.x;
    const y = zombie.y;

    bullet.destroy();
    zombie.destroy();

    scene.score++;

    scene.scoreText.setText(`SCORE  ${String(scene.score).padStart(4, "0")}`);

    impact(scene, x, y);
  });

  // PLAYER COLLISION WITH ZOMBIE
  this.physics.add.overlap(this.player, this.zombies, () => {
    endGame(scene);
  });

  // ZOMBIE SPAWNING
  this.spawnTimer = this.time.addEvent({
    delay: 1050,
    loop: true,

    callback: () => {
      if (scene.isGameOver) return;

      const zombie = scene.zombies.create(
        GAME_WIDTH + 50,
        Phaser.Math.Between(105, GAME_HEIGHT - 95),
        "zombie",
      );

      const zombieWidth = 130;

      zombie.setDisplaySize(
        zombieWidth,
        zombieWidth * (zombie.height / zombie.width),
      );

      zombie.setVelocityX(
        -Phaser.Math.Between(155, 230) - Math.min(scene.score * 3, 130),
      );

      zombie.setDepth(3);

      zombie.body.setSize(zombie.width * 0.6, zombie.height * 0.75);

      zombie.body.setOffset(zombie.width * 0.2, zombie.height * 0.15);
    },
  });
}

// CALCULATE BAZOOKA MUZZLE POSITION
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

  bullet.setDisplaySize(60, 25);

  bullet.setVelocity(720, 0);

  bullet.setDepth(7);

  bullet.setTint(0xc6ff54);

  bullet.body.setAllowGravity(false);

  // MUZZLE FLASH
  const flash = scene.add.circle(
    position.x + 9,
    position.y,
    12,
    0xc6ff54,
    0.95,
  );

  flash.setDepth(8);

  scene.tweens.add({
    targets: flash,
    alpha: 0,
    scale: 2.2,
    duration: 95,

    onComplete: () => {
      flash.destroy();
    },
  });

  // SMALL CAMERA SHAKE
  scene.cameras.main.shake(45, 0.0011);
}

// ZOMBIE HIT EFFECT
function impact(scene, x, y) {
  for (let i = 0; i < 7; i++) {
    const particle = scene.add.circle(
      x,
      y,
      Phaser.Math.Between(2, 5),
      0xa5ff4f,
    );

    particle.setDepth(10);

    const angle = (Math.PI * 2 * i) / 7;

    scene.tweens.add({
      targets: particle,

      x: x + Math.cos(angle) * 32,

      y: y + Math.sin(angle) * 32,

      alpha: 0,

      duration: 250,

      onComplete: () => {
        particle.destroy();
      },
    });
  }
}

// GAME OVER
function endGame(scene) {
  if (scene.isGameOver) return;

  scene.isGameOver = true;

  scene.physics.pause();

  scene.spawnTimer.remove();

  scene.player.setTint(0xff6666);

  // Dark overlay
  scene.add
    .rectangle(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2,
      GAME_WIDTH,
      GAME_HEIGHT,
      0x060b12,
      0.72,
    )
    .setDepth(40);

  // Game over title
  scene.add
    .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 38, "CRACKED!", {
      fontFamily: "Arial, sans-serif",
      fontSize: "64px",
      fontStyle: "bold",
      color: "#ff6576",
    })
    .setOrigin(0.5)
    .setDepth(41);

  // Final score
  scene.add
    .text(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 35,
      `FINAL SCORE ${scene.score} • CLICK RESTART`,
      {
        fontFamily: "Arial, sans-serif",
        fontSize: "20px",
        color: "#ffffff",
      },
    )
    .setOrigin(0.5)
    .setDepth(41);
}

// GAME UPDATE LOOP
function update(time, delta) {
  if (this.isGameOver) return;

  const seconds = Math.min(delta, 50) / 1000;

  // Movement direction
  let direction =
    Number(this.cursors.down.isDown || this.sKey.isDown) -
    Number(this.cursors.up.isDown || this.wKey.isDown);

  // Touch movement
  if (this.touchTargetY != null) {
    const difference = this.touchTargetY - this.player.y;

    direction = Math.abs(difference) < 8 ? 0 : Math.sign(difference);
  }

  // Update player position
  this.player.y = Phaser.Math.Clamp(
    this.player.y + direction * this.moveSpeed * seconds,
    95,
    GAME_HEIGHT - 95,
  );

  // Keyboard and touch shooting
  if (this.fireKey.isDown || this.touchFire) {
    fire(this, time);
  }

  // Remove off-screen bullets
  this.bullets.children.each((bullet) => {
    if (bullet.active && bullet.x > GAME_WIDTH + 60) {
      bullet.destroy();
    }
  });

  // Remove off-screen zombies
  this.zombies.children.each((zombie) => {
    if (zombie.active && zombie.x < -90) {
      zombie.destroy();
    }
  });
}
