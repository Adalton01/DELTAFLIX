(function (global) {
  "use strict";

  /*
   * Compatibilidade com o main.js.
   * Não fornece catálogo fictício.
   * O catálogo verdadeiro é administrado por DeltaflixData e DeltaflixIPTV.
   */

  global.DeltaflixCatalog = {
    getLists: function () {
      return [];
    }
  };

  global.DeltaflixCatalogAdapter = {
    getSections: function () {
      return [];
    }
  };

})(window);