// ===== CONFIGURACIÓN FIREBASE =====
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, collection, doc, setDoc, getDoc, updateDoc, increment, addDoc, query, orderBy, onSnapshot } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { getAuth, signInWithPopup, GoogleAuthProvider, FacebookAuthProvider, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyDVGLeTjwAanmt9CQzPdKoeobx0SGur1uQ",
  authDomain: "movimientosmysj.firebaseapp.com",
  projectId: "movimientosmysj",
  storageBucket: "movimientosmysj.firebasestorage.app",
  messagingSenderId: "1025682798044",
  appId: "1:1025682798044:web:481494ada4cf96556f94b19"
};

// Inicializar Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
const facebookProvider = new FacebookAuthProvider();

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
document.getElementById("closeModal").addEventListener("click", cerrarModal);
document.querySelector(".post-modal-overlay").addEventListener("click", cerrarModal);

function cerrarModal() {
  modal.classList.remove("active");
  document.body.style.overflow = "";
  postIdActual = null;
}

// ===== AUTENTICACIÓN CON GOOGLE Y FACEBOOK =====
onAuthStateChanged(auth, (user) => {
  currentUser = user;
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
      input.disabled = true;
    }
  });

  // Actualizar botones de enviar
  document.querySelectorAll('.send-comment').forEach(btn => {
    btn.disabled = !currentUser;
  });
}

function mostrarOpcionesLogin() {
  const opcion = confirm("Elegí tu método de inicio de sesión:\n\nAceptar = Google\nCancelar = Facebook");
  
  if (opcion) {
    loginConGoogle();
  } else {
    loginConFacebook();
  }
}

async function loginConGoogle() {
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (error) {
    console.error("Error al iniciar sesión con Google:", error);
    alert("Error al iniciar sesión con Google. Por favor intentá de nuevo.");
  }
}

async function loginConFacebook() {
  try {
    await signInWithPopup(auth, facebookProvider);
  } catch (error) {
    console.error("Error al iniciar sesión con Facebook:", error);
    alert("Error al iniciar sesión con Facebook. Por favor intentá de nuevo.");
  }
}

async function cerrarSesion() {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Error al cerrar sesión:", error);
  }
}

// ===== SISTEMA DE LIKES =====
async function inicializarLikes() {
  document.querySelectorAll(".post").forEach(async (post) => {
    const postId = post.getAttribute("data-post-id");
    const likesSpan = post.querySelector(".likes");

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
    alert("Tenés que iniciar sesión para comentar");
    return;
  }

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
  } catch (error) {
    console.error("Error al agregar comentario:", error);
    alert("Error al agregar comentario. Por favor intentá de nuevo.");
  }
}

function escucharComentarios(post) {
  const postId = post.getAttribute("data-post-id");
  const commentsList = post.querySelector(".comments-list");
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
  const commentsList = modal.querySelector(".comments-list");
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

  // Hacer que el input abra login si no está autenticado
  input.addEventListener("click", () => {
    if (!currentUser) {
      mostrarOpcionesLogin();
    }
  });

  sendBtn.addEventListener("click", async () => {
    if (!currentUser) {
      mostrarOpcionesLogin();
      return;
    }

    const texto = input.value.trim();

    if (texto) {
      await agregarComentario(postId, texto);
      input.value = "";
    }
  });

  input.addEventListener("keypress", (e) => {
    if (e.key === "Enter" && currentUser) {
      sendBtn.click();
    }
  });

  escucharComentarios(post);
});

// Manejar envío de comentarios en modal
const modalSendBtn = modal.querySelector(".send-comment");
const modalInput = modal.querySelector(".comment-input");

modalInput.addEventListener("click", () => {
  if (!currentUser) {
    mostrarOpcionesLogin();
  }
});

modalSendBtn.addEventListener("click", async () => {
  if (!currentUser) {
    mostrarOpcionesLogin();
    return;
  }

  const texto = modalInput.value.trim();
  
  if (texto && postIdActual) {
    await agregarComentario(postIdActual, texto);
    modalInput.value = "";
  }
});

modalInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter" && currentUser) {
    modalSendBtn.click();
  }
});

// Inicializar al cargar la página
inicializarLikes();