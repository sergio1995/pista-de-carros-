// tm_controls.js
export class GestureControls {
    constructor(modelUrl) {
        this.modelUrl = modelUrl;
        this.model = null;
        this.webcam = null;
        this.maxPredictions = 0;
        this.isReady = false;

        // Control state
        this.throttle = 0; // 0 to 1
        this.steering = 0; // -1 (left) to 1 (right)

        // Input sources
        this.startKeys = { w: false, s: false, a: false, d: false, ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false };

        // Labels for debugging
        this.currentLabel = "Loading...";

        // Keyboard listeners
        window.addEventListener('keydown', (e) => this.startKeys[e.key] = true);
        window.addEventListener('keyup', (e) => this.startKeys[e.key] = false);
    }

    async init(containerId, labelId) {
        // Fallback checks
        if (!window.tmImage) {
            console.warn("Teachable Machine library not loaded.");
            alert("Librería de IA no cargada. Usar teclado.");
            return false;
        }

        const modelURL = this.modelUrl + "model.json";
        const metadataURL = this.modelUrl + "metadata.json";

        try {
            this.model = await window.tmImage.load(modelURL, metadataURL);
            this.maxPredictions = this.model.getTotalClasses();

            const flip = true;
            this.webcam = new window.tmImage.Webcam(200, 200, flip);
            await this.webcam.setup();
            await this.webcam.play();
            window.requestAnimationFrame(this.loop.bind(this));

            const container = document.getElementById(containerId);
            if (container) container.appendChild(this.webcam.canvas);

            this.isReady = true;
            console.log("TM Model Loaded.");
            return true;

        } catch (e) {
            console.error("Error loading TM model or Camera:", e);
            alert("No se pudo iniciar la cámara. Se usarán controles de teclado.");
            return false;
        }
    }

    async loop() {
        if (this.isReady) {
            this.webcam.update(); // update the webcam frame
            await this.predict();
        }
        window.requestAnimationFrame(this.loop.bind(this));
    }

    async predict() {
        const prediction = await this.model.predict(this.webcam.canvas);

        let gestureThrottle = 0;
        let gestureSteering = 0;
        let activeClass = "Neutral";
        let maxProb = 0;

        // Find highest probability class
        for (let i = 0; i < this.maxPredictions; i++) {
            const p = prediction[i];
            if (p.probability > maxProb) {
                maxProb = p.probability;
                activeClass = p.className;
            }
        }

        const lowerClass = activeClass.toLowerCase();

        // Debug/Feedback
        const labelContainer = document.getElementById("label-container");
        if (labelContainer) {
            labelContainer.innerHTML = `Detectando: <b>${activeClass}</b> (${(maxProb * 100).toFixed(0)}%)`;
            labelContainer.style.color = maxProb > 0.6 ? "#00ff00" : "white";
        }

        // Logic Threshold
        if (maxProb > 0.6) {
            // LEFT Mappings
            if (lowerClass.includes("izquierda") || lowerClass.includes("left") || lowerClass.includes("class 1")) {
                gestureSteering = 1;
            }
            // RIGHT Mappings
            else if (lowerClass.includes("derecha") || lowerClass.includes("right") || lowerClass.includes("class 2")) {
                gestureSteering = -1;
            }
            // BOOST: "dedos arriba aceleró"
            else if (lowerClass.includes("arriba") || lowerClass.includes("aceleró") || lowerClass.includes("up")) {
                gestureThrottle = 1;
            }
            // BRAKE: "dedos hacia abajo retrocede"
            else if (lowerClass.includes("abajo") || lowerClass.includes("retrocede") || lowerClass.includes("down")) {
                gestureThrottle = -1;
            }
        }

        this.throttle = gestureThrottle;
        this.steering = gestureSteering;
    }

    getControls() {
        // Merge Keyboard and Gesture
        let outThrottle = this.throttle;
        let outSteering = this.steering;

        if (this.startKeys['ArrowUp'] || this.startKeys['w']) outThrottle = 1;
        if (this.startKeys['ArrowLeft'] || this.startKeys['a']) outSteering = 1; // Left is positive in my logic
        if (this.startKeys['ArrowRight'] || this.startKeys['d']) outSteering = -1;

        return {
            throttle: outThrottle,
            steering: outSteering
        };
    }
}
