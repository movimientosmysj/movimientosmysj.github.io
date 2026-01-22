// ===== CONFIGURACIÓN FIREBASE =====
// IMPORTANTE: Reemplazá esto con tu configuración de Firebase
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, collection, doc, setDoc, getDoc, updateDoc, increment, addDoc, query, orderBy, onSnapshot } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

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

// ===== SISTEMA DE LIKES =====
async function inicializarLikes() {
  document.querySelectorAll(".post").forEach(async (post) => {
    const postId = post.getAttribute("data-post-id");
    const likesSpan = post.querySelector(".likes");

    // Crear documento si no existe
    const postRef = doc(db, "posts", postId);
    const postDoc = await getDoc(postRef);

    if (!postDoc.exists()) {
      await setDoc(postRef, { likes: 0 });
      likesSpan.textContent = "0";
    } else {
      likesSpan.textContent = postDoc.data().likes || 0;
    }

    // Escuchar cambios en tiempo real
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

  // Escuchar cambios en tiempo real en el modal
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
  try {
    const comentariosRef = collection(db, "posts", postId, "comentarios");
    
    await addDoc(comentariosRef, {
      texto: texto,
      fecha: new Date().toISOString(),
      timestamp: Date.now()
    });
  } catch (error) {
    console.error("Error al agregar comentario:", error);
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
        <strong>Usuario:</strong> ${comentario.texto}
        <div style="font-size: 11px; color: #64748b; margin-top: 4px;">${fechaFormateada}</div>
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
        <strong>Usuario:</strong> ${comentario.texto}
        <div style="font-size: 11px; color: #64748b; margin-top: 4px;">${fechaFormateada}</div>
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

  sendBtn.addEventListener("click", async () => {
    const texto = input.value.trim();

    if (texto) {
      await agregarComentario(postId, texto);
      input.value = "";
    }
  });

  input.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      sendBtn.click();
    }
  });

  // Escuchar comentarios en tiempo real
  escucharComentarios(post);
});

// Manejar envío de comentarios en modal
const modalSendBtn = modal.querySelector(".send-comment");
const modalInput = modal.querySelector(".comment-input");

modalSendBtn.addEventListener("click", async () => {
  const texto = modalInput.value.trim();
  
  if (texto && postIdActual) {
    await agregarComentario(postIdActual, texto);
    modalInput.value = "";
  }
});

modalInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    modalSendBtn.click();
  }
});

// Inicializar al cargar la página
inicializarLikes();