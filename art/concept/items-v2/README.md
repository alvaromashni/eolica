# Cartas de itens — conceitos v2 aprovados

20 itens de `src/data/items.json`, distribuídos em quatro pranchas com cinco frentes e uma proposta de verso cada. Gerados pela ferramenta integrada ImageGen.

Revisão solicitada: reduzir detalhes, hachuras e elementos por carta, remover o amarelado das áreas brancas. A v2 usa objetos isolados, fundos simples, contornos grossos, poucos detalhes internos e faixas brancas neutras. Direção visual aprovada por Alvinho em 03/12/2026.

| Prancha | Itens |
| --- | --- |
| [Cripta — achados](cripta-01.png) | Poção Menor, Vela de Sebo, Anel de Cobre, Amuleto de Osso, Escudo Rachado |
| [Cripta — relíquias](cripta-02.png) | Adaga de Osso, Cálice da Cripta, Elmo do Cavaleiro, Espada Flamejante, Coroa do Rei Ossudo |
| [Floresta Viva](floresta-viva.png) | Seiva Pegajosa, Semente Ancestral, Broquel de Casca, Espinho Real, Coração da Mãe-Raiz |
| [Covil do Dragão](covil-do-dragao.png) | Cinza Vulcânica, Escama Rubra, Brasa Eterna, Lança Incandescente, Coração do Dragão |

Os nomes, raridades e preços seguem os dados atuais. Estes PNGs permanecem conceitos-fonte. A A05 implementa os 20 itens em SVG (`src/ui/art/itemArt.ts`) e nas prateleiras 3D (`src/ui/world/worldMerchandise.ts`), com silhuetas simplificadas e paleta do jogo. Letras, números e ações são renderizados pela interface, sem recortar o texto das pranchas. As conversões de itens compartilham a identidade visual com as cartas de combate da A04.

Os prompts completos e o mapeamento por ID estão em [prompts.json](prompts.json). Nenhum arquivo de gameplay foi alterado.


## Histórico e implementação

As pranchas foram salvas como direção aprovada no PR #27; o conteúdo do Covil entrou pelo PR #26. A implementação visual da A05 cobre os 20 IDs, sem mudar dados ou regras de gameplay. As capturas da versão integrada estão em `art/screens/a05/`; o procedimento de revisão é `npm run build` e `node scripts/capture-a05.mjs`.
