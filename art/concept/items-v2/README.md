# Cartas de itens — conceitos v2 aprovados

20 itens de `src/data/items.json`, distribuídos em quatro pranchas com cinco frentes e uma proposta de verso cada. Gerados pela ferramenta integrada ImageGen.

Revisão solicitada: reduzir detalhes, hachuras e elementos por carta, remover o amarelado das áreas brancas. A v2 usa objetos isolados, fundos simples, contornos grossos, poucos detalhes internos e faixas brancas neutras. Direção visual aprovada por Alvinho em 03/12/2026.

| Prancha | Itens |
| --- | --- |
| [Cripta — achados](cripta-01.png) | Poção Menor, Vela de Sebo, Anel de Cobre, Amuleto de Osso, Escudo Rachado |
| [Cripta — relíquias](cripta-02.png) | Adaga de Osso, Cálice da Cripta, Elmo do Cavaleiro, Espada Flamejante, Coroa do Rei Ossudo |
| [Floresta Viva](floresta-viva.png) | Seiva Pegajosa, Semente Ancestral, Broquel de Casca, Espinho Real, Coração da Mãe-Raiz |
| [Covil do Dragão](covil-do-dragao.png) | Cinza Vulcânica, Escama Rubra, Brasa Eterna, Lança Incandescente, Coração do Dragão |

Os nomes, raridades e preços seguem os dados atuais. A arte é conceitual: letras e números devem ser renderizados pela interface na implementação, e as proporções/molduras devem ser padronizadas. A geração ainda apresenta alguma variação de sombreamento entre pranchas; não se trata de sprites finais.

Os prompts completos e o mapeamento por ID estão em [prompts.json](prompts.json). Nenhum arquivo de gameplay foi alterado.


## Escopo e dependência de conteúdo

Este PR salva a direção visual aprovada. As cartas ainda não estão integradas à interface do jogo. Os 15 itens da Cripta e Floresta já existem na main; os cinco itens do Covil do Dragão estão no PR #26 (https://github.com/alvaromashni/eolica/pull/26). A prancha antecipa esse conteúdo sem alterar os dados de gameplay.

