(function (global) {
    "use strict";

    var CHAVE = "deltaflix.acessibilidade.v1";
    var AJUSTES = {
        padrao: "0px",
        grande: "4px",
        muitoGrande: "8px",
        maximo: "12px"
    };

    var DESLOCAMENTOS = {
        padrao: "0px",
        grande: "-24px",
        muitoGrande: "-48px",
        maximo: "-72px"
    };

    var nivelAtual = "padrao";
    var armazenamentoDisponivel = true;

    function nivelValido(nivel) {
        return Object.prototype.hasOwnProperty.call(AJUSTES, nivel);
    }

    function aplicar(nivel) {
        if (!nivelValido(nivel)) {
            nivel = "padrao";
        }

        nivelAtual = nivel;

        document.documentElement.style.setProperty(
            "--df-font-adjustment",
            AJUSTES[nivel]
        );

        document.documentElement.style.setProperty(
            "--df-hero-offset",
            DESLOCAMENTOS[nivel]
        );
    }

    function informarStatus(mensagem) {
        var status = document.getElementById("accessibility-font-status");

        if (status) {
            status.textContent = mensagem;
        }
    }

    function salvar(nivel) {
        try {
            global.localStorage.setItem(CHAVE, nivel);
            armazenamentoDisponivel = true;
            return true;
        } catch (erro) {
            armazenamentoDisponivel = false;
            return false;
        }
    }

    function carregar() {
        var nivelSalvo = "padrao";

        try {
            var valor = global.localStorage.getItem(CHAVE);

            if (nivelValido(valor)) {
                nivelSalvo = valor;
            }
        } catch (erro) {
            armazenamentoDisponivel = false;
        }

        aplicar(nivelSalvo);
    }

    function inicializarControle() {
        var seletor = document.getElementById("accessibility-font-size");

        if (!seletor) {
            return;
        }

        seletor.value = nivelAtual;

        seletor.addEventListener("change", function () {
            var novoNivel = seletor.value;

            if (!nivelValido(novoNivel)) {
                seletor.value = nivelAtual;
                return;
            }

            aplicar(novoNivel);

            if (salvar(novoNivel)) {
                informarStatus("Tamanho da fonte atualizado e preferência salva.");
            } else {
                informarStatus("Tamanho atualizado, mas não foi possível salvar a preferência neste dispositivo.");
            }
        });
    }

    function inicializar() {
        carregar();
        inicializarControle();

        if (!armazenamentoDisponivel) {
            informarStatus("Armazenamento indisponível. A preferência poderá não ser mantida ao reiniciar o aplicativo.");
        }
    }

    document.addEventListener("DOMContentLoaded", inicializar);

    global.DeltaflixAcessibilidade = {
        obterNivel: function () {
            return nivelAtual;
        },
        aplicar: aplicar
    };

}(window));

