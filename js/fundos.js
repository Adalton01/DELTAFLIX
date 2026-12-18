/* DELTAFLIX — Galeria de papéis de parede (Etapa 6)
 * ES5 puro, Tizen 4.0. Imagens locais + gradientes/cor sólida (sem internet).
 * Papel de parede por perfil: { tipo: "padrao"|"imagem"|"gradiente"|"cor",
 *   valor, escurecimento (0-0.9), camada (0-0.6) }. */
(function (global) {
  "use strict";

  var FUNDO_PADRAO = {
    tipo: "padrao",
    valor: "",
    escurecimento: 0.62,
    camada: 0.35,
  };

  /* Fotografias locais Pexels, reduzidas para 1600 px e compatíveis com M56. */
  var GALERIA = [
    { id: "wp-padrao", nome: "Padrão DELTA", categoria: "Padrão", tipo: "padrao", valor: "" },
    { id: "cinema-1", nome: "Sala de cinema", categoria: "Filmes e cinema", tipo: "imagem", valor: "img/fundos/pexels-7991486.jpg" },
    { id: "cinema-2", nome: "Projetor e cortina vermelha", categoria: "Filmes e cinema", tipo: "imagem", valor: "img/fundos/pexels-36136492.jpg" },
    { id: "cinema-3", nome: "Projetor clássico", categoria: "Filmes e cinema", tipo: "imagem", valor: "img/fundos/pexels-11092278.jpg" },
    { id: "anim-1", nome: "Estúdio de animação", categoria: "Animações", tipo: "imagem", valor: "img/fundos/pexels-34411122.jpg" },
    { id: "anim-2", nome: "Storyboard ilustrado", categoria: "Animações", tipo: "imagem", valor: "img/fundos/pexels-8085954.jpg" },
    { id: "anim-3", nome: "Criação de desenhos", categoria: "Animações", tipo: "imagem", valor: "img/fundos/pexels-5642015.jpg" },
    { id: "food-1", nome: "Hambúrguer artesanal", categoria: "Culinária", tipo: "imagem", valor: "img/fundos/pexels-1639557.jpg" },
    { id: "food-2", nome: "Mesa gastronômica", categoria: "Culinária", tipo: "imagem", valor: "img/fundos/pexels-376464.jpg" },
    { id: "food-3", nome: "Prato preparado", categoria: "Culinária", tipo: "imagem", valor: "img/fundos/pexels-70497.jpg" },
    { id: "nature-1", nome: "Costa montanhosa", categoria: "Natureza", tipo: "imagem", valor: "img/fundos/pexels-803197.jpg" },
    { id: "nature-2", nome: "Mar ao entardecer", categoria: "Natureza", tipo: "imagem", valor: "img/fundos/pexels-4567049.jpg" },
    { id: "nature-3", nome: "Montanhas e mar", categoria: "Natureza", tipo: "imagem", valor: "img/fundos/pexels-14237585.jpg" },
    { id: "tech-1", nome: "Retrato digital", categoria: "Tecnologia", tipo: "imagem", valor: "img/fundos/pexels-3861969.jpg" },
    { id: "tech-2", nome: "Código projetado", categoria: "Tecnologia", tipo: "imagem", valor: "img/fundos/pexels-5473955.jpg" },
    { id: "tech-3", nome: "Tela de mercado digital", categoria: "Tecnologia", tipo: "imagem", valor: "img/fundos/pexels-7567529.jpg" },
    { id: "car-1", nome: "Carro esportivo", categoria: "Carros e motos", tipo: "imagem", valor: "img/fundos/pexels-358220.jpg" },
    { id: "car-2", nome: "Carro em movimento", categoria: "Carros e motos", tipo: "imagem", valor: "img/fundos/pexels-120049.jpg" },
    { id: "car-3", nome: "Automóvel clássico", categoria: "Carros e motos", tipo: "imagem", valor: "img/fundos/pexels-210019.jpg" },
    { id: "sport-1", nome: "Atleta em ação", categoria: "Esportes", tipo: "imagem", valor: "img/fundos/pexels-358070.jpg" },
    { id: "sport-2", nome: "Esporte em equipe", categoria: "Esportes", tipo: "imagem", valor: "img/fundos/pexels-209841.jpg" },
    { id: "sport-3", nome: "Competição esportiva", categoria: "Esportes", tipo: "imagem", valor: "img/fundos/pexels-863988.jpg" },
    { id: "art-1", nome: "Arquitetura contemporânea", categoria: "Arte e decoração", tipo: "imagem", valor: "img/fundos/pexels-1571460.jpg" },
    { id: "art-2", nome: "Interior acolhedor", categoria: "Arte e decoração", tipo: "imagem", valor: "img/fundos/pexels-1642125.jpg" },
    { id: "art-3", nome: "Design de interiores", categoria: "Arte e decoração", tipo: "imagem", valor: "img/fundos/pexels-2029667.jpg" },
    /* Efeitos, texturas e cores (mantidos da Etapa 6) */
    {
      id: "wp-grad-aurora",
      nome: "Aurora Vermelha",
      categoria: "Efeitos luminosos",
      tipo: "gradiente",
      valor:
        "radial-gradient(ellipse at 30% 20%, rgba(229,9,20,0.35), transparent 55%), linear-gradient(150deg, #0a0a0d, #1a0d10 60%, #090a0d)",
    },
    {
      id: "wp-grad-neon",
      nome: "Malha Neon",
      categoria: "Texturas",
      tipo: "gradiente",
      valor:
        "repeating-linear-gradient(115deg, #0a0a0f 0 46px, rgba(229,9,20,0.12) 46px 48px), linear-gradient(200deg, #0a0a0f, #180a0e)",
    },
    {
      id: "wp-grad-carvao",
      nome: "Carvão Fino",
      categoria: "Texturas",
      tipo: "gradiente",
      valor: "repeating-linear-gradient(45deg, #0b0c10 0 3px, #0e1016 3px 6px)",
    },
    {
      id: "wp-grad-brasa",
      nome: "Brasa Profunda",
      categoria: "Efeitos luminosos",
      tipo: "gradiente",
      valor:
        "radial-gradient(ellipse at 50% 85%, rgba(229,9,20,0.4), transparent 60%), linear-gradient(180deg, #08080a, #140a0c)",
    },
    {
      id: "wp-cor-grafite",
      nome: "Grafite sólido",
      categoria: "Cores sólidas",
      tipo: "cor",
      valor: "#101218",
    },
    {
      id: "wp-cor-preto",
      nome: "Preto cinema",
      categoria: "Cores sólidas",
      tipo: "cor",
      valor: "#050608",
    },
  ];

  function galeria() {
    return GALERIA;
  }

  function porId(id) {
    for (var i = 0; i < GALERIA.length; i += 1) {
      if (GALERIA[i].id === id) {
        return GALERIA[i];
      }
    }
    return GALERIA[0];
  }

  /* Lê/define o fundo no perfil ativo (via DeltaflixPerfis). */
  function fundoDoPerfil() {
    var P = global.DeltaflixPerfis;
    var d = P.dadosPerfilAtivo();
    var caminhoConhecido = false;
    var i;
    if (d.fundo && d.fundo.tipo === "imagem") {
      for (i = 0; i < GALERIA.length; i += 1) {
        if (GALERIA[i].tipo === "imagem" && GALERIA[i].valor === d.fundo.valor) {
          caminhoConhecido = true;
          break;
        }
      }
      /* Atualiza escolhas antigas da Etapa 7 que apontavam para SVGs removidos. */
      if (!caminhoConhecido) {
        d.fundo = JSON.parse(JSON.stringify(FUNDO_PADRAO));
        P.salvar();
      }
    }
    if (!d.fundo) {
      d.fundo = JSON.parse(JSON.stringify(FUNDO_PADRAO));
      P.salvar();
    }
    return d.fundo;
  }

  function definirFundo(config) {
    var P = global.DeltaflixPerfis;
    var d = P.dadosPerfilAtivo();
    d.fundo = {
      tipo: config.tipo,
      valor: config.valor || "",
      escurecimento:
        typeof config.escurecimento === "number"
          ? config.escurecimento
          : FUNDO_PADRAO.escurecimento,
      camada:
        typeof config.camada === "number" ? config.camada : FUNDO_PADRAO.camada,
    };
    P.salvar();
    return d.fundo;
  }

  function restaurarPadrao() {
    return definirFundo(FUNDO_PADRAO);
  }

  /* Aplica o fundo do perfil ativo no elemento .app-shell. */
  function aplicar() {
    var f = fundoDoPerfil();
    var shell = document.querySelector(".app-shell");
    if (!shell) {
      return;
    }
    /* Remove fundos anteriores. */
    shell.style.backgroundImage = "";
    shell.style.backgroundColor = "";
    var overlay = document.getElementById("fundo-overlay");
    if (overlay) {
      overlay.parentNode.removeChild(overlay);
    }

    /* Etapa 7: escurecimento como primeira camada da pilha de backgrounds —
     * fica sobre a imagem e sob o conteúdo, sem elemento extra (M56 ok). */
    var velo =
      "linear-gradient(rgba(5,6,8," +
      f.escurecimento +
      "), rgba(5,6,8," +
      f.escurecimento +
      "))";
    if (f.tipo === "imagem") {
      shell.style.backgroundImage = velo + ', url("' + f.valor + '")';
      shell.style.backgroundSize = "cover";
      shell.style.backgroundPosition = "center";
    } else if (f.tipo === "gradiente") {
      shell.style.backgroundImage = velo + ", " + f.valor;
    } else if (f.tipo === "cor") {
      shell.style.backgroundColor = f.valor;
      shell.style.backgroundImage = velo;
    } else {
      return; /* "padrao": CSS base assume. */
    }
  }

  /* Aplica um fundo com escurecimento especificado (usado na prévia ao vivo). */
  function aplicarComEscurecimento(item, esc) {
    var shell = document.querySelector(".app-shell");
    if (!shell) {
      return;
    }
    var velo =
      "linear-gradient(rgba(5,6,8," + esc + "), rgba(5,6,8," + esc + "))";
    if (item.tipo === "imagem") {
      shell.style.backgroundImage = velo + ', url("' + item.valor + '")';
      shell.style.backgroundSize = "cover";
      shell.style.backgroundPosition = "center";
    } else if (item.tipo === "gradiente") {
      shell.style.backgroundImage = velo + ", " + item.valor;
    } else if (item.tipo === "cor") {
      shell.style.backgroundColor = item.valor;
      shell.style.backgroundImage = velo;
    }
  }

  global.DeltaflixFundos = {
    GALERIA: GALERIA,
    FUNDO_PADRAO: FUNDO_PADRAO,
    galeria: galeria,
    porId: porId,
    fundoDoPerfil: fundoDoPerfil,
    definirFundo: definirFundo,
    restaurarPadrao: restaurarPadrao,
    aplicar: aplicar,
    aplicarComEscurecimento: aplicarComEscurecimento,
  };
})(window);
