// ===== CONFIGURACIÓN FIREBASE =====
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.8.0/firebase-app.js";
import { getFirestore, collection, doc, setDoc, getDoc, updateDoc, increment, addDoc, query, orderBy, onSnapshot } from "https://www.gstatic.com/firebasejs/12.8.0/firebase-firestore.js";
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.8.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyDVGLeCjwAanmt9CQ2PdKoeobx0S6uf1uQ",
  authDomain: "movimientosmysj.firebaseapp.com",
  projectId: "movimientosmysj",
  storageBucket: "movimientosmysj.firebasestorage.app",
  messagingSenderId: "1025682798044",
  appId: "1:1025682798044:web:481404ada6f96556f94b19"
};

// Inicializar Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

// Estado del usuario
let currentUser = null;

// ===== MODAL =====
const modal = document.getElementById("postModal");
const modalImg = document.getElementById("modalImage");
const modalAuthor = document.getElementById("modalAuthor");
const modalSubtitle = document.getElementById("modalSubtitle");
const modalText = document.getElementById("modalText");
const modalLikes = document.getElementById("modalLikes");
let postIdActual = null;

// Abrir modal al hacer click en imagen
document.querySelectorAll(".post-image").forEach(img => {
  img.addEventListener("click", () => {
    const post = img.closest(".post");
    postIdActual = post.getAttribute("data-post-id");

    modalImg.src = img.src;
    modalAuthor.textContent = post.querySelector(".post-info strong").textContent;
    modalSubtitle.textContent = post.querySelector(".post-info span").textContent;
    modalText.textContent = post.querySelector(".post-text").textContent;

    cargarLikesEnModal(postIdActual);
    escucharComentariosModal(postIdActual);

    modal.classList.add("active");
    document.body.style.overflow = "hidden";
  });
});

// Cerrar modal
if (document.getElementById("closeModal")) {
  document.getElementById("closeModal").addEventListener("click", cerrarModal);
}
if (document.querySelector(".post-modal-overlay")) {
  document.querySelector(".post-modal-overlay").addEventListener("click", cerrarModal);
}

function cerrarModal() {
  modal.classList.remove("active");
  document.body.style.overflow = "";
  postIdActual = null;
}

// ===== AUTENTICACIÓN CON GOOGLE =====
onAuthStateChanged(auth, (user) => {
  currentUser = user;
  console.log("Estado de autenticación:", currentUser ? "Logueado" : "No logueado");
  actualizarUIAutenticacion();
});

function actualizarUIAutenticacion() {
  // Actualizar inputs de comentarios
  document.querySelectorAll('.comment-input').forEach(input => {
    if (currentUser) {
      input.placeholder = `Comentar como ${currentUser.displayName}...`;
      input.disabled = false;
    } else {
      input.placeholder = "Iniciá sesión para comentar...";
      input.disabled = false; // Dejarlo habilitado para que puedan hacer click
    }
  });

  // Actualizar botones de enviar
  document.querySelectorAll('.send-comment').forEach(btn => {
    btn.disabled = false; // Siempre habilitado
    if (currentUser) {
      btn.textContent = "Enviar";
    } else {
      btn.textContent = "Iniciar sesión";
    }
  });
}

async function loginConGoogle() {
  console.log("Intentando login con Google...");
  try {
    const result = await signInWithPopup(auth, googleProvider);
    console.log("Login exitoso:", result.user.displayName);
  } catch (error) {
    console.error("Error al iniciar sesión con Google:", error);
    alert("Error al iniciar sesión con Google. Por favor intentá de nuevo.");
  }
}

async function cerrarSesion() {
  try {
    await signOut(auth);
    console.log("Sesión cerrada");
  } catch (error) {
    console.error("Error al cerrar sesión:", error);
  }
}

// ===== SISTEMA DE LIKES =====
async function inicializarLikes() {
  document.querySelectorAll(".post").forEach(async (post) => {
    const postId = post.getAttribute("data-post-id");
    const likesSpan = post.querySelector(".likes");

    if (!likesSpan) return;

    const postRef = doc(db, "posts", postId);
    const postDoc = await getDoc(postRef);

    if (!postDoc.exists()) {
      await setDoc(postRef, { likes: 0 });
      likesSpan.textContent = "0";
    } else {
      likesSpan.textContent = postDoc.data().likes || 0;
    }

    onSnapshot(postRef, (doc) => {
      if (doc.exists()) {
        likesSpan.textContent = doc.data().likes || 0;
      }
    });
  });
}

async function cargarLikesEnModal(postId) {
  const postRef = doc(db, "posts", postId);
  const postDoc = await getDoc(postRef);

  if (postDoc.exists()) {
    modalLikes.textContent = postDoc.data().likes || 0;
  }

  onSnapshot(postRef, (doc) => {
    if (doc.exists()) {
      modalLikes.textContent = doc.data().likes || 0;
    }
  });
}

// Manejar clicks en botón "Me gusta" en posts
document.querySelectorAll(".post").forEach(post => {
  const likeBtn = post.querySelector(".like");
  const postId = post.getAttribute("data-post-id");

  if (!likeBtn) return;

  likeBtn.addEventListener("click", async () => {
    const postRef = doc(db, "posts", postId);

    try {
      await updateDoc(postRef, {
        likes: increment(1)
      });
    } catch (error) {
      console.error("Error al dar like:", error);
    }
  });
});

// ===== SISTEMA DE COMENTARIOS =====
async function agregarComentario(postId, texto) {
  if (!currentUser) {
    console.log("Usuario no autenticado, abriendo login...");
    await loginConGoogle();
    return;
  }

  console.log("Agregando comentario...");
  try {
    const comentariosRef = collection(db, "posts", postId, "comentarios");
    
    await addDoc(comentariosRef, {
      texto: texto,
      userId: currentUser.uid,
      userName: currentUser.displayName,
      userPhoto: currentUser.photoURL,
      fecha: new Date().toISOString(),
      timestamp: Date.now()
    });
    console.log("Comentario agregado exitosamente");
  } catch (error) {
    console.error("Error al agregar comentario:", error);
    alert("Error al agregar comentario. Por favor intentá de nuevo.");
  }
}

function escucharComentarios(post) {
  const postId = post.getAttribute("data-post-id");
  const commentsList = post.querySelector(".comments-list");

  if (!commentsList) return;

  const comentariosRef = collection(db, "posts", postId, "comentarios");
  const q = query(comentariosRef, orderBy("timestamp", "asc"));

  onSnapshot(q, (snapshot) => {
    commentsList.innerHTML = "";
    
    snapshot.forEach((doc) => {
      const comentario = doc.data();
      const fecha = new Date(comentario.fecha);
      const fechaFormateada = fecha.toLocaleString("es-AR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });

      const comentarioDiv = document.createElement("div");
      comentarioDiv.className = "comment-item";
      comentarioDiv.innerHTML = `
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
          <img src="${comentario.userPhoto}" alt="${comentario.userName}" 
               style="width: 32px; height: 32px; border-radius: 50%; object-fit: cover;">
          <strong style="color: #facc15;">${comentario.userName}</strong>
        </div>
        <div style="margin-left: 40px;">
          ${comentario.texto}
          <div style="font-size: 11px; color: #64748b; margin-top: 4px;">${fechaFormateada}</div>
        </div>
      `;
      commentsList.appendChild(comentarioDiv);
    });
  });
}

function escucharComentariosModal(postId) {
  if (!modal) return;
  
  const commentsList = modal.querySelector(".comments-list");
  if (!commentsList) return;

  const comentariosRef = collection(db, "posts", postId, "comentarios");
  const q = query(comentariosRef, orderBy("timestamp", "asc"));

  onSnapshot(q, (snapshot) => {
    commentsList.innerHTML = "";
    
    snapshot.forEach((doc) => {
      const comentario = doc.data();
      const fecha = new Date(comentario.fecha);
      const fechaFormateada = fecha.toLocaleString("es-AR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });

      const comentarioDiv = document.createElement("div");
      comentarioDiv.className = "comment-item";
      comentarioDiv.innerHTML = `
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
          <img src="${comentario.userPhoto}" alt="${comentario.userName}" 
               style="width: 32px; height: 32px; border-radius: 50%; object-fit: cover;">
          <strong style="color: #facc15;">${comentario.userName}</strong>
        </div>
        <div style="margin-left: 40px;">
          ${comentario.texto}
          <div style="font-size: 11px; color: #64748b; margin-top: 4px;">${fechaFormateada}</div>
        </div>
      `;
      commentsList.appendChild(comentarioDiv);
    });
  });
}

// Manejar envío de comentarios en posts
document.querySelectorAll(".post").forEach(post => {
  const sendBtn = post.querySelector(".send-comment");
  const input = post.querySelector(".comment-input");
  const postId = post.getAttribute("data-post-id");

  if (!sendBtn || !input) return;

  // Hacer que el input abra login si no está autenticado
  input.addEventListener("click", async (e) => {
    console.log("Click en input, usuario:", currentUser ? "logueado" : "no logueado");
    if (!currentUser) {
      e.preventDefault();
      await loginConGoogle();
    }
  });

  sendBtn.addEventListener("click", async (e) => {
    e.preventDefault();
    console.log("Click en botón enviar");
    
    if (!currentUser) {
      console.log("No hay usuario, abriendo login...");
      await loginConGoogle();
      return;
    }

    const texto = input.value.trim();
    console.log("Texto del comentario:", texto);

    if (texto) {
      await agregarComentario(postId, texto);
      input.value = "";
    } else {
      console.log("Texto vacío, no se envía");
    }
  });

  input.addEventListener("keypress", async (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      console.log("Enter presionado");
      if (!currentUser) {
        await loginConGoogle();
      } else {
        sendBtn.click();
      }
    }
  });

  escucharComentarios(post);
});

// Manejar envío de comentarios en modal
if (modal) {
  const modalSendBtn = modal.querySelector(".send-comment");
  const modalInput = modal.querySelector(".comment-input");

  if (modalSendBtn && modalInput) {
    modalInput.addEventListener("click", async (e) => {
      console.log("Click en input modal");
      if (!currentUser) {
        e.preventDefault();
        await loginConGoogle();
      }
    });

    modalSendBtn.addEventListener("click", async (e) => {
      e.preventDefault();
      console.log("Click en botón enviar modal");
      
      if (!currentUser) {
        await loginConGoogle();
        return;
      }

      const texto = modalInput.value.trim();
      console.log("Texto del comentario modal:", texto);
      
      if (texto && postIdActual) {
        await agregarComentario(postIdActual, texto);
        modalInput.value = "";
      }
    });

    modalInput.addEventListener("keypress", async (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        if (!currentUser) {
          await loginConGoogle();
        } else {
          modalSendBtn.click();
        }
      }
    });
  }
}

// Inicializar al cargar la página
console.log("Inicializando Firebase...");
inicializarLikes();