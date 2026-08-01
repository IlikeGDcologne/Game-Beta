const mapData = {
  minX: 1,
  maxX: 14,
  minY: 4,
  maxY: 12,
  blockedSpaces: {
    "7x4": true,
    "1x11": true,
    "12x10": true,
    "4x7": true,
    "5x7": true,
    "6x7": true,
    "8x6": true,
    "9x6": true,
    "10x6": true,
    "7x9": true,
    "8x9": true,
    "9x9": true,
  },
};

// Options for Player Colors... these are in the same order as our sprite sheet
const playerColors = ["blue", "red", "orange", "yellow", "green", "purple"];

//Misc Helpers
function randomFromArray(array) {
  return array[Math.floor(Math.random() * array.length)];
}
function getKeyString(x, y) {
  return `${x}x${y}`;
}

function createName() {
  const prefix = randomFromArray([
    "COOL",
    "SUPER",
    "HIP",
    "SMUG",
    "COOL",
    "SILKY",
    "GOOD",
    "SAFE",
    "DEAR",
    "DAMP",
    "WARM",
    "RICH",
    "LONG",
    "DARK",
    "SOFT",
    "BUFF",
    "DOPE",
  ]);
  const animal = randomFromArray([
    "BEAR",
    "DOG",
    "CAT",
    "FOX",
    "LAMB",
    "LION",
    "BOAR",
    "GOAT",
    "VOLE",
    "SEAL",
    "PUMA",
    "MULE",
    "BULL",
    "BIRD",
    "BUG",
  ]);
  return `${prefix} ${animal}`;
}

function isSolid(x,y) {

  const blockedNextSpace = mapData.blockedSpaces[getKeyString(x, y)];
  return (
    blockedNextSpace ||
    x >= mapData.maxX ||
    x < mapData.minX ||
    y >= mapData.maxY ||
    y < mapData.minY
  )
}

function getRandomSafeSpot() {
  //We don't look things up by key here, so just return an x/y
  return randomFromArray([
    { x: 1, y: 4 },
    { x: 2, y: 4 },
    { x: 1, y: 5 },
    { x: 2, y: 6 },
    { x: 2, y: 8 },
    { x: 2, y: 9 },
    { x: 4, y: 8 },
    { x: 5, y: 5 },
    { x: 5, y: 8 },
    { x: 5, y: 10 },
    { x: 5, y: 11 },
    { x: 11, y: 7 },
    { x: 12, y: 7 },
    { x: 13, y: 7 },
    { x: 13, y: 6 },
    { x: 13, y: 8 },
    { x: 7, y: 6 },
    { x: 7, y: 7 },
    { x: 7, y: 8 },
    { x: 8, y: 8 },
    { x: 10, y: 8 },
    { x: 8, y: 8 },
    { x: 11, y: 4 },
  ]);
}


(function () {

  let playerId;
  let playerRef;
  let players = {};
  let playerElements = {};
  let coins = {};
  let coinElements = {};
  let chatRef;
  let sprinting = false;
  let movementSound = null;

function playMovementSound() {

  const sound = sprinting ? sprintSound : walkSound;

  if (movementSound === sound) return;

  stopMovementSound();

  movementSound = sound;
  movementSound.currentTime = 0;
  movementSound.play();

}

function stopMovementSound() {

  if (!movementSound) return;

  movementSound.pause();
  movementSound.currentTime = 0;
  movementSound = null;

}

  const gameContainer = document.querySelector(".game-container");
  const playerNameInput = document.querySelector("#player-name");
  const playerColorButton = document.querySelector("#player-color");
  const chatInput = document.querySelector("#chat-input");
  const chatMessages = document.querySelector("#chat-messages");
  const clearChatButton = document.querySelector("#clear-chat");
  const playerList = document.querySelector("#player-list");
  const onlineCount = document.querySelector("#online-count");
  const walkSound = new Audio("sounds/walk.mp3");
  const sprintSound = new Audio("sounds/sprint.mp3");
  const coinSound = new Audio("sounds/coin.mp3");
  const bgMusic = new Audio("sounds/forest.mp3");
  const settingsButton = document.querySelector("#settingsButton");
  const settingsModal = document.querySelector("#settingsModal");
  const closeSettings = document.querySelector("#closeSettings");
  const emotes = document.querySelectorAll(".emote");
  const musicToggle = document.querySelector("#musicToggle");
  const sfxVolume = document.querySelector("#sfxVolume");
  const emoteButton = document.querySelector("#emoteButton");
  const emotePicker = document.querySelector("#emotePicker");

bgMusic.loop = true;

bgMusic.volume = 0.4;

walkSound.loop = true;
sprintSound.loop = true;

walkSound.volume = 0.3;
sprintSound.volume = 0.3;
coinSound.volume = 0.5;


  function placeCoin() {
    const { x, y } = getRandomSafeSpot();
    const coinRef = firebase.database().ref(`coins/${getKeyString(x, y)}`);
    coinRef.set({
      x,
      y,
    })

    const coinTimeouts = [2000, 3000, 4000, 5000];
    setTimeout(() => {
      placeCoin();
    }, randomFromArray(coinTimeouts));
  }

  function attemptGrabCoin(x, y) {
    const key = getKeyString(x, y);
    if (coins[key]) {
      // Remove this key from data, then uptick Player's coin count
      firebase.database().ref(`coins/${key}`).remove();
      playerRef.update({
        coins: players[playerId].coins + 1,
      })
      coinSound.currentTime = 0;
coinSound.play();
    }
  }


  function handleArrowPress(xChange=0, yChange=0) {
    const newX = players[playerId].x + xChange;
    const newY = players[playerId].y + yChange;
    if (!isSolid(newX, newY)) {
      //move to the next space
      players[playerId].x = newX;
      players[playerId].y = newY;
      if (xChange === 1) {
        players[playerId].direction = "right";
      }
      if (xChange === -1) {
        players[playerId].direction = "left";
      }
      playerRef.set(players[playerId]);
      playMovementSound();
attemptGrabCoin(newX, newY);

if (sprinting) {
  setTimeout(() => {
    handleArrowPress(xChange, yChange);
  }, 90);
}
    }
  }

  function initGame() {

    new KeyPressListener("ArrowUp", () => handleArrowPress(0, -1))
    new KeyPressListener("ArrowDown", () => handleArrowPress(0, 1))
    new KeyPressListener("ArrowLeft", () => handleArrowPress(-1, 0))
    new KeyPressListener("ArrowRight", () => handleArrowPress(1, 0))

    new KeyPressListener("KeyW", () => handleArrowPress(0, -1));
    new KeyPressListener("KeyS", () => handleArrowPress(0, 1));
    new KeyPressListener("KeyA", () => handleArrowPress(-1, 0));
    new KeyPressListener("KeyD", () => handleArrowPress(1, 0));

    const allPlayersRef = firebase.database().ref(`players`);
    const allCoinsRef = firebase.database().ref(`coins`);
    chatRef = firebase.database().ref("chat");

    allPlayersRef.on("value", (snapshot) => {
      //Fires whenever a change occurs
      players = snapshot.val() || {};
      playerList.innerHTML = "";

onlineCount.innerText = Object.keys(players).length;

Object.values(players).forEach((player) => {

  const div = document.createElement("div");

  div.className = "player-entry";

  div.innerHTML =
    (player.id === playerId ? "🟢 <strong>You</strong> - " : "🟢 ") +
    player.name;

  playerList.appendChild(div);

});
      Object.keys(players).forEach((key) => {
        const characterState = players[key];
        let el = playerElements[key];
        // Now update the DOM
        el.querySelector(".Character_name").innerText = characterState.name;
        el.querySelector(".Character_coins").innerText = characterState.coins;
        el.setAttribute("data-color", characterState.color);
        el.setAttribute("data-direction", characterState.direction);
        const left = 16 * characterState.x + "px";
        const top = 16 * characterState.y - 4 + "px";
        el.style.transform = `translate3d(${left}, ${top}, 0)`;

        // EMOTES
    const emoteBubble = el.querySelector(".EmoteBubble");

    if (characterState.emote) {
        emoteBubble.style.display = "flex";
        emoteBubble.innerText = characterState.emote;
    } else {
        emoteBubble.style.display = "none";
    }
      })
    })
    allPlayersRef.on("child_added", (snapshot) => {
      //Fires whenever a new node is added the tree
      const addedPlayer = snapshot.val();
      const characterElement = document.createElement("div");
      characterElement.classList.add("Character", "grid-cell");
      if (addedPlayer.id === playerId) {
        characterElement.classList.add("you");
      }
      characterElement.innerHTML = (`
  <div class="Character_shadow grid-cell"></div>
  <div class="Character_sprite grid-cell"></div>

  <div class="SpeechBubble"></div>
  <div class="EmoteBubble"></div>

  <div class="Character_name-container">
    <span class="Character_name"></span>
    <span class="Character_coins">0</span>
  </div>

  <div class="Character_you-arrow"></div>
`);
      playerElements[addedPlayer.id] = characterElement;

      //Fill in some initial state
      characterElement.querySelector(".Character_name").innerText = addedPlayer.name;
      characterElement.querySelector(".Character_coins").innerText = addedPlayer.coins;
      characterElement.setAttribute("data-color", addedPlayer.color);
      characterElement.setAttribute("data-direction", addedPlayer.direction);
      const left = 16 * addedPlayer.x + "px";
      const top = 16 * addedPlayer.y - 4 + "px";
      characterElement.style.transform = `translate3d(${left}, ${top}, 0)`;
      gameContainer.appendChild(characterElement);
    })


    //Remove character DOM element after they leave
    allPlayersRef.on("child_removed", (snapshot) => {
      const removedKey = snapshot.val().id;
      gameContainer.removeChild(playerElements[removedKey]);
      delete playerElements[removedKey];
    })


    //New - not in the video!
    //This block will remove coins from local state when Firebase `coins` value updates
    allCoinsRef.on("value", (snapshot) => {
      coins = snapshot.val() || {};
    });
    //

    allCoinsRef.on("child_added", (snapshot) => {
      const coin = snapshot.val();
      const key = getKeyString(coin.x, coin.y);
      coins[key] = true;

      // Create the DOM Element
      const coinElement = document.createElement("div");
      coinElement.classList.add("Coin", "grid-cell");
      coinElement.innerHTML = `
        <div class="Coin_shadow grid-cell"></div>
        <div class="Coin_sprite grid-cell"></div>
      `;

      // Position the Element
      const left = 16 * coin.x + "px";
      const top = 16 * coin.y - 4 + "px";
      coinElement.style.transform = `translate3d(${left}, ${top}, 0)`;

      // Keep a reference for removal later and add to DOM
      coinElements[key] = coinElement;
      gameContainer.appendChild(coinElement);
    })
    allCoinsRef.on("child_removed", (snapshot) => {
      const {x,y} = snapshot.val();
      const keyToRemove = getKeyString(x,y);
      gameContainer.removeChild( coinElements[keyToRemove] );
      delete coinElements[keyToRemove];
    })


    //Updates player name with text input
    playerNameInput.addEventListener("change", (e) => {
      const newName = e.target.value || createName();
      playerNameInput.value = newName;
      playerRef.update({
        name: newName
      })
    })

    musicToggle.addEventListener("change", () => {

    if (musicToggle.checked) {
        bgMusic.play().catch(() => {});
    } else {
        bgMusic.pause();
    }

});

emoteButton.addEventListener("click", () => {
    emotePicker.classList.toggle("show");
    emoteButton.classList.toggle("open");
});

sfxVolume.addEventListener("input", () => {

    const volume = Number(sfxVolume.value);

    walkSound.volume = volume;
    sprintSound.volume = volume;
    coinSound.volume = volume;

});

settingsModal.addEventListener("click", (e) => {

    if (e.target === settingsModal) {
        settingsModal.classList.add("hidden");
    }

});

emotes.forEach(button=>{

    button.addEventListener("click",()=>{

        playerRef.update({

    emote: button.innerText

});
emotePicker.classList.remove("show");

setTimeout(()=>{

    playerRef.update({

        emote:null

    });

},2500);

    });

});

    //Update player color on button click
    playerColorButton.addEventListener("click", () => {
      const mySkinIndex = playerColors.indexOf(players[playerId].color);
      const nextColor = playerColors[mySkinIndex + 1] || playerColors[0];
      playerRef.update({
        color: nextColor
      })
    })

    chatInput.addEventListener("keydown", (e) => {

  if (e.key !== "Enter") return;

  const text = chatInput.value.trim();

  if (!text) return;

  chatRef.push({
    id: playerId,
    name: players[playerId].name,
    text: text,
    time: Date.now()
  });

  chatInput.value = "";

});

clearChatButton.addEventListener("click", () => {

  chatMessages.innerHTML = "";

});

settingsButton.addEventListener("click", () => {
    settingsModal.classList.remove("hidden");
});

closeSettings.addEventListener("click", () => {
    settingsModal.classList.add("hidden");
});

  chatRef.limitToLast(50).on("child_added", (snapshot)=>{

  const message = snapshot.val();

  const div = document.createElement("div");

  div.className = "chat-message";

  div.innerHTML = `<strong>${message.name}:</strong> ${message.text}`;

  chatMessages.appendChild(div);

  const player = playerElements[message.id];

if(player){

  const bubble = player.querySelector(".SpeechBubble");

  bubble.innerText = message.text;

  bubble.style.display = "block";

  clearTimeout(bubble.hideTimer);

  bubble.hideTimer = setTimeout(()=>{

    bubble.style.display = "none";

  },3000);

}

  chatMessages.scrollTop = chatMessages.scrollHeight;

});

  chatInput.value = "";

};

document.addEventListener("keydown", (e) => {
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
    sprinting = true;
  }
});

document.addEventListener("keyup", (e) => {
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
    sprinting = false;
  }
});

document.addEventListener("keyup", (e) => {

  if (
    e.code === "ArrowUp" ||
    e.code === "ArrowDown" ||
    e.code === "ArrowLeft" ||
    e.code === "ArrowRight" ||
    e.code === "KeyW" ||
    e.code === "KeyA" ||
    e.code === "KeyS" ||
    e.code === "KeyD"
  ) {
    stopMovementSound();
  }

});

    //Place my first coin
    placeCoin();

  firebase.auth().onAuthStateChanged((user) => {
    console.log(user)
    if (user) {
      //You're logged in!
      playerId = user.uid;
      playerRef = firebase.database().ref(`players/${playerId}`);

      const name = createName();
      playerNameInput.value = name;

      const {x, y} = getRandomSafeSpot();


      playerRef.set({
        id: playerId,
        name,
        direction: "right",
        color: randomFromArray(playerColors),
        x,
        y,
        coins: 0,
      })

      //Remove me from Firebase when I diconnect
      playerRef.onDisconnect().remove();

      //Begin the game now that we are signed in
      initGame();

      bgMusic.play().catch(() => {});
    } else {
      //You're logged out.
    }
  })

  firebase.auth().signInAnonymously().catch((error) => {
    var errorCode = error.code;
    var errorMessage = error.message;
    // ...
    console.log(errorCode, errorMessage);
  });


})();
