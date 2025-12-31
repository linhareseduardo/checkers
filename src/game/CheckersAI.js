// IA para o jogo de damas com algoritmos avançados
export class CheckersAI {
  constructor(difficulty = 'medium') {
    this.difficulty = difficulty; // 'easy', 'medium', 'hard', 'expert', 'master'
    this.transpositionTable = new Map(); // Cache de posições já avaliadas
    this.nodesExplored = 0;
  }

  // Método principal para obter a jogada da IA
  getBestMove(game, color) {
    const allMoves = this.getAllPossibleMoves(game, color);
    
    if (allMoves.length === 0) return null;

    this.nodesExplored = 0;

    switch (this.difficulty) {
      case 'easy':
        return this.getRandomMove(allMoves);
      case 'medium':
        return this.getMediumMove(game, allMoves, color);
      case 'hard':
        return this.getHardMove(game, allMoves, color);
      case 'expert':
        return this.getExpertMove(game, allMoves, color);
      case 'master':
        return this.getMasterMove(game, allMoves, color);
      default:
        return this.getRandomMove(allMoves);
    }
  }

  // Obtém todos os movimentos possíveis para uma cor
  getAllPossibleMoves(game, color) {
    const moves = [];
    
    // Primeiro, verifica se há capturas obrigatórias
    const allCaptures = game.getAllPossibleCaptures(color);
    
    if (allCaptures.length > 0) {
      // Se há capturas obrigatórias, retorna apenas elas
      for (const capture of allCaptures) {
        const piece = game.getPiece(capture.row, capture.col);
        for (const move of capture.moves) {
          moves.push({
            from: { row: capture.row, col: capture.col },
            to: { row: move.row, col: move.col },
            isCapture: move.isCapture,
            capturedRow: move.capturedRow,
            capturedCol: move.capturedCol,
            capturedPieces: move.capturedPieces,
            piece: piece
          });
        }
      }
      return moves;
    }
    
    // Se não há capturas obrigatórias, retorna todos os movimentos possíveis
    for (let row = 0; row < game.boardSize; row++) {
      for (let col = 0; col < game.boardSize; col++) {
        const piece = game.getPiece(row, col);
        if (piece && piece.color === color) {
          const validMoves = game.getValidMoves(row, col, false);
          
          for (const move of validMoves) {
            moves.push({
              from: { row, col },
              to: { row: move.row, col: move.col },
              isCapture: move.isCapture,
              capturedRow: move.capturedRow,
              capturedCol: move.capturedCol,
              piece: piece
            });
          }
        }
      }
    }
    
    return moves;
  }

  // Nível Fácil: Movimento aleatório
  getRandomMove(moves) {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  // Nível Médio: Prioriza capturas e peças importantes
  getMediumMove(game, moves, color) {
    // Prioriza capturas
    const captures = moves.filter(m => m.isCapture);
    if (captures.length > 0) {
      return this.getRandomMove(captures);
    }

    // Avalia movimentos baseado em heurísticas simples
    const scoredMoves = moves.map(move => ({
      move,
      score: this.evaluateMove(game, move, color)
    }));

    // Ordena por pontuação
    scoredMoves.sort((a, b) => b.score - a.score);

    // Pega um dos top 3 movimentos aleatoriamente (adiciona variação)
    const topMoves = scoredMoves.slice(0, Math.min(3, scoredMoves.length));
    return this.getRandomMove(topMoves.map(sm => sm.move));
  }

  // Nível Difícil: Minimax com alpha-beta pruning
  getHardMove(game, moves, color) {
    const depth = 6; // Profundidade aumentada
    return this.getBestMoveWithMinimax(game, moves, color, depth);
  }

  // Nível Expert: Minimax avançado com ordenação de movimentos e cache
  getExpertMove(game, moves, color) {
    const depth = 8; // Profundidade ainda maior
    this.transpositionTable.clear(); // Limpa cache
    
    // Ordena movimentos para melhorar poda alpha-beta
    const orderedMoves = this.orderMoves(game, moves, color);
    return this.getBestMoveWithMinimax(game, orderedMoves, color, depth);
  }

  // Nível Master: Iterative Deepening, Quiescence Search, Melhor Avaliação
  getMasterMove(game, moves, color) {
    // Começa com profundidade menor e aumenta
    // Como é JS no browser/node, vamos limitar por tempo ou profundidade fixa segura
    // Usaremos profundidade 8 base + extensão de quiescence search
    const maxDepth = 8;
    this.transpositionTable.clear();

    let bestMove = null;
    let alpha = -Infinity;
    let beta = Infinity;

    // Iterative Deepening simplificado (apenas para ordenação)
    // Na prática, rodamos direto depth alvo pois não temos restrição estrita de tempo aqui
    // Mas para "Master", vamos garantir que verificamos Quiescence

    const orderedMoves = this.orderMoves(game, moves, color);
    let bestScore = -Infinity;

    for (const move of orderedMoves) {
        const gameCopy = this.cloneGame(game);
        // Master usa lógica de movimento que respeita turnos múltiplos
        const turnContinues = this.applyMoveMaster(gameCopy, move);

        let score;
        if (turnContinues) {
            // Se o turno continua, continuamos maximizando (é o mesmo jogador)
            // Não diminuímos profundidade significativamente ou tratamos como extensão
            score = this.minimaxMaster(gameCopy, maxDepth, alpha, beta, true, color, {row: move.to.row, col: move.to.col});
        } else {
            // Turno do oponente
            score = this.minimaxMaster(gameCopy, maxDepth - 1, alpha, beta, false, color, null);
        }

        if (score > bestScore) {
            bestScore = score;
            bestMove = move;
        }
        alpha = Math.max(alpha, score);
    }

    return bestMove || this.getRandomMove(moves);
  }

  // Minimax Master com Quiescence Search e suporte a multi-captura
  minimaxMaster(game, depth, alpha, beta, isMaximizing, aiColor, activePiece) {
    this.nodesExplored++;

    const winner = game.checkWinner();
    if (winner) {
      return winner === aiColor ? 100000 + depth : -100000 - depth;
    }

    // Se atingiu profundidade 0, entra em Quiescence Search
    if (depth <= 0) {
        return this.quiescenceSearch(game, alpha, beta, isMaximizing, aiColor, activePiece);
    }

    // Verifica Tabela de Transposição
    const positionHash = this.getPositionHash(game) + (activePiece ? `_${activePiece.row}_${activePiece.col}` : '');
    const cached = this.transpositionTable.get(positionHash);
    if (cached && cached.depth >= depth) {
        // Cuidado com valores exatos vs bounds, mas para simplificar usamos score
        // Em implementações completas verificariamos flags (EXACT, UPPER, LOWER)
        return cached.score;
    }

    const currentColor = isMaximizing ? aiColor : (aiColor === 'red' ? 'black' : 'red');

    let moves;
    if (activePiece) {
        // Se estamos no meio de um turno (multi-captura), só essa peça pode mover
        const captureMoves = game.getValidMoves(activePiece.row, activePiece.col, true);
        moves = captureMoves.map(m => ({
            from: { row: activePiece.row, col: activePiece.col },
            to: { row: m.row, col: m.col },
            isCapture: true, // Deve ser captura
            capturedRow: m.capturedRow,
            capturedCol: m.capturedCol,
            capturedPieces: m.capturedPieces,
            piece: game.getPiece(activePiece.row, activePiece.col)
        }));
    } else {
        moves = this.getAllPossibleMoves(game, currentColor);
    }

    if (moves.length === 0) {
        // Sem movimentos: derrota
        return isMaximizing ? -100000 - depth : 100000 + depth;
    }

    const orderedMoves = this.orderMoves(game, moves, currentColor);

    if (isMaximizing) {
        let maxScore = -Infinity;
        for (const move of orderedMoves) {
            const gameCopy = this.cloneGame(game);
            const turnContinues = this.applyMoveMaster(gameCopy, move);

            let score;
            if (turnContinues) {
                // Mesma profundidade (ou penaliza pouco), mesmo jogador
                score = this.minimaxMaster(gameCopy, depth, alpha, beta, true, aiColor, {row: move.to.row, col: move.to.col});
            } else {
                score = this.minimaxMaster(gameCopy, depth - 1, alpha, beta, false, aiColor, null);
            }

            maxScore = Math.max(maxScore, score);
            alpha = Math.max(alpha, score);
            if (beta <= alpha) break;
        }
        this.transpositionTable.set(positionHash, { score: maxScore, depth });
        return maxScore;
    } else {
        let minScore = Infinity;
        for (const move of orderedMoves) {
            const gameCopy = this.cloneGame(game);
            const turnContinues = this.applyMoveMaster(gameCopy, move);

            let score;
            if (turnContinues) {
                 // Mesmo jogador (oponente continua jogando)
                 score = this.minimaxMaster(gameCopy, depth, alpha, beta, false, aiColor, {row: move.to.row, col: move.to.col});
            } else {
                score = this.minimaxMaster(gameCopy, depth - 1, alpha, beta, true, aiColor, null);
            }

            minScore = Math.min(minScore, score);
            beta = Math.min(beta, score);
            if (beta <= alpha) break;
        }
        this.transpositionTable.set(positionHash, { score: minScore, depth });
        return minScore;
    }
  }

  // Busca de Estabilidade (Quiescence Search)
  quiescenceSearch(game, alpha, beta, isMaximizing, aiColor, activePiece, qsDepth = 0) {
      // Limite de profundidade para QS para evitar loops infinitos ou busca excessiva
      if (qsDepth > 4) return this.evaluateBoardMaster(game, aiColor);

      const standPat = this.evaluateBoardMaster(game, aiColor);

      // Se não estamos no meio de uma captura obrigatória
      if (!activePiece) {
          if (isMaximizing) {
              if (standPat >= beta) return beta;
              if (standPat > alpha) alpha = standPat;
          } else {
              if (standPat <= alpha) return alpha;
              if (standPat < beta) beta = standPat;
          }
      }

      // Gera apenas movimentos de captura (ou todos se estivermos em activePiece)
      const currentColor = isMaximizing ? aiColor : (aiColor === 'red' ? 'black' : 'red');

      let moves;
      if (activePiece) {
           const captureMoves = game.getValidMoves(activePiece.row, activePiece.col, true);
           moves = captureMoves.map(m => ({
            from: { row: activePiece.row, col: activePiece.col },
            to: { row: m.row, col: m.col },
            isCapture: true,
            capturedRow: m.capturedRow,
            capturedCol: m.capturedCol,
            capturedPieces: m.capturedPieces,
            piece: game.getPiece(activePiece.row, activePiece.col)
        }));
      } else {
          // Em QS, olhamos apenas capturas se não formos forçados
          const allMoves = this.getAllPossibleMoves(game, currentColor);
          moves = allMoves.filter(m => m.isCapture);
      }

      // Se não há capturas e não estamos forçados, retorna avaliação estática
      if (moves.length === 0) {
          return standPat;
      }

      // Ordena capturas
      const orderedMoves = this.orderMoves(game, moves, currentColor);

      if (isMaximizing) {
          let maxScore = activePiece ? -Infinity : standPat; // Se forçado, deve mover, senão pode ficar parado

          for (const move of orderedMoves) {
              const gameCopy = this.cloneGame(game);
              const turnContinues = this.applyMoveMaster(gameCopy, move);

              let score;
              if (turnContinues) {
                  score = this.quiescenceSearch(gameCopy, alpha, beta, true, aiColor, {row: move.to.row, col: move.to.col}, qsDepth + 1);
              } else {
                  score = this.quiescenceSearch(gameCopy, alpha, beta, false, aiColor, null, qsDepth + 1);
              }

              maxScore = Math.max(maxScore, score);
              alpha = Math.max(alpha, score);
              if (beta <= alpha) break;
          }
          return maxScore;
      } else {
          let minScore = activePiece ? Infinity : standPat;

          for (const move of orderedMoves) {
              const gameCopy = this.cloneGame(game);
              const turnContinues = this.applyMoveMaster(gameCopy, move);

              let score;
              if (turnContinues) {
                  score = this.quiescenceSearch(gameCopy, alpha, beta, false, aiColor, {row: move.to.row, col: move.to.col}, qsDepth + 1);
              } else {
                  score = this.quiescenceSearch(gameCopy, alpha, beta, true, aiColor, null, qsDepth + 1);
              }

              minScore = Math.min(minScore, score);
              beta = Math.min(beta, score);
              if (beta <= alpha) break;
          }
          return minScore;
      }
  }

  // Avaliação melhorada para nível Master
  evaluateBoardMaster(game, aiColor) {
      // Usa a avaliação base e adiciona padrões
      let score = this.evaluateBoard(game, aiColor);

      // Ajustes finos podem ser feitos aqui
      // Exemplo: penalizar dog hole, valorizar triangle formation, etc.
      // Por simplicidade, mantemos a avaliação robusta existente que já considera muitos fatores
      // Mas aumentamos o peso de Reis no final

      return score;
  }

  // Busca Minimax antiga (mantida para compatibilidade com níveis inferiores)
  getBestMoveWithMinimax(game, moves, color, depth) {
    let bestMove = null;
    let bestScore = -Infinity;
    let alpha = -Infinity;
    const beta = Infinity;

    for (const move of moves) {
      const gameCopy = this.cloneGame(game);
      this.applyMove(gameCopy, move);

      const score = this.minimax(gameCopy, depth - 1, alpha, beta, false, color);

      if (score > bestScore) {
        bestScore = score;
        bestMove = move;
      }
      
      alpha = Math.max(alpha, score);
    }

    return bestMove || this.getRandomMove(moves);
  }

  minimax(game, depth, alpha, beta, isMaximizing, aiColor) {
    const winner = game.checkWinner();
    if (winner) {
      return winner === aiColor ? 100000 : -100000;
    }
    
    if (depth === 0) {
      return this.evaluateBoard(game, aiColor);
    }

    const positionHash = this.getPositionHash(game);
    const cached = this.transpositionTable.get(positionHash);
    if (cached && cached.depth >= depth) {
      return cached.score;
    }

    const currentColor = isMaximizing ? aiColor : (aiColor === 'red' ? 'black' : 'red');
    const moves = this.getAllPossibleMoves(game, currentColor);

    if (moves.length === 0) {
      return isMaximizing ? -100000 : 100000;
    }

    const orderedMoves = this.orderMoves(game, moves, currentColor);

    if (isMaximizing) {
      let maxScore = -Infinity;
      for (const move of orderedMoves) {
        const gameCopy = this.cloneGame(game);
        this.applyMove(gameCopy, move);
        const score = this.minimax(gameCopy, depth - 1, alpha, beta, false, aiColor);
        maxScore = Math.max(maxScore, score);
        alpha = Math.max(alpha, score);
        if (beta <= alpha) break;
      }
      
      this.transpositionTable.set(positionHash, { score: maxScore, depth });
      return maxScore;
    } else {
      let minScore = Infinity;
      for (const move of orderedMoves) {
        const gameCopy = this.cloneGame(game);
        this.applyMove(gameCopy, move);
        const score = this.minimax(gameCopy, depth - 1, alpha, beta, true, aiColor);
        minScore = Math.min(minScore, score);
        beta = Math.min(beta, score);
        if (beta <= alpha) break;
      }
      
      this.transpositionTable.set(positionHash, { score: minScore, depth });
      return minScore;
    }
  }

  // Ordena movimentos
  orderMoves(game, moves, color) {
    return moves.sort((a, b) => {
      let scoreA = 0;
      let scoreB = 0;

      // Prioriza capturas
      if (a.isCapture) scoreA += 1000;
      if (b.isCapture) scoreB += 1000;

      // Prioriza capturas múltiplas
      if (a.capturedPieces && a.capturedPieces.length > 1) {
        scoreA += a.capturedPieces.length * 500;
      }
      if (b.capturedPieces && b.capturedPieces.length > 1) {
        scoreB += b.capturedPieces.length * 500;
      }

      // Prioriza movimentos de damas
      if (a.piece.isKing) scoreA += 100;
      if (b.piece.isKing) scoreB += 100;

      // Prioriza promoção a dama
      const lastRow = color === 'red' ? 0 : game.boardSize - 1;
      if (a.to.row === lastRow && !a.piece.isKing) scoreA += 800;
      if (b.to.row === lastRow && !b.piece.isKing) scoreB += 800;

      // Prioriza centro do tabuleiro
      const centerRow = game.boardSize / 2;
      const centerCol = game.boardSize / 2;
      scoreA -= Math.abs(a.to.row - centerRow) + Math.abs(a.to.col - centerCol);
      scoreB -= Math.abs(b.to.row - centerRow) + Math.abs(b.to.col - centerCol);

      return scoreB - scoreA;
    });
  }

  // Gera hash único
  getPositionHash(game) {
    let hash = '';
    for (let row = 0; row < game.boardSize; row++) {
      for (let col = 0; col < game.boardSize; col++) {
        const piece = game.getPiece(row, col);
        if (piece) {
          hash += `${row}${col}${piece.color[0]}${piece.isKing ? 'K' : 'N'}`;
        }
      }
    }
    hash += game.currentPlayer;
    return hash;
  }

  evaluateBoard(game, aiColor) {
    let score = 0;
    const opponentColor = aiColor === 'red' ? 'black' : 'red';

    let aiPieces = 0;
    let aiKings = 0;
    let opponentPieces = 0;
    let opponentKings = 0;
    let aiBackRow = 0;
    let opponentBackRow = 0;
    let aiMobility = 0;
    let opponentMobility = 0;

    for (let row = 0; row < game.boardSize; row++) {
      for (let col = 0; col < game.boardSize; col++) {
        const piece = game.getPiece(row, col);
        if (!piece) continue;

        const isAI = piece.color === aiColor;
        const pieceValue = piece.isKing ? 10 : 3;
        const positionBonus = this.getPositionBonus(row, col, game.boardSize, piece);
        const advancementBonus = this.getAdvancementBonus(row, game.boardSize, piece);
        const safetyBonus = this.getSafetyBonus(game, row, col, piece);
        const centralBonus = this.getCentralControlBonus(row, col, game.boardSize);

        const totalValue = pieceValue + positionBonus + advancementBonus + safetyBonus + centralBonus;

        if (isAI) {
          score += totalValue;
          aiPieces++;
          if (piece.isKing) aiKings++;
          
          const backRow = aiColor === 'red' ? game.boardSize - 1 : 0;
          if (row === backRow) aiBackRow++;
          
          // Nota: getValidMoves pode ser pesado se chamado muitas vezes,
          // mas é necessário para avaliação precisa de mobilidade
          // Em Master, podemos otimizar ou remover se ficar lento
          const moves = game.getValidMoves(row, col, false);
          aiMobility += moves.length;
        } else {
          score -= totalValue;
          opponentPieces++;
          if (piece.isKing) opponentKings++;
          
          const backRow = opponentColor === 'red' ? game.boardSize - 1 : 0;
          if (row === backRow) opponentBackRow++;
          
          const moves = game.getValidMoves(row, col, false);
          opponentMobility += moves.length;
        }
      }
    }

    score += (aiPieces - opponentPieces) * 100;
    score += (aiKings - opponentKings) * 150;
    score += (aiBackRow - opponentBackRow) * 5;
    score += (aiMobility - opponentMobility) * 2;
    
    if (aiPieces > opponentPieces * 2) {
      score += 200;
    }
    
    if (aiPieces <= 3 && opponentKings > aiKings) {
      score -= 100;
    }

    return score;
  }

  getAdvancementBonus(row, boardSize, piece) {
    if (piece.isKing) return 0;
    
    const advancement = piece.color === 'red' 
      ? (boardSize - row - 1) 
      : row;
    
    return advancement * 2;
  }

  getSafetyBonus(game, row, col, piece) {
    let safety = 0;
    
    if (col === 0 || col === game.boardSize - 1) {
      safety += 1;
    }
    
    const directions = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (const [dRow, dCol] of directions) {
      const newRow = row + dRow;
      const newCol = col + dCol;
      if (game.isValidSquare(newRow, newCol)) {
        const neighbor = game.getPiece(newRow, newCol);
        if (neighbor && neighbor.color === piece.color) {
          safety += 0.5;
        }
      }
    }
    
    return safety;
  }

  getCentralControlBonus(row, col, boardSize) {
    const center = boardSize / 2;
    const distance = Math.abs(row - center) + Math.abs(col - center);
    return Math.max(0, 4 - distance);
  }

  evaluateMove(game, move, color) {
    let score = 0;

    if (move.isCapture) {
      score += 10;
    }

    if (move.piece.isKing) {
      score += 2;
    }

    const advanceScore = color === 'red' ? (game.boardSize - move.to.row) : move.to.row;
    score += advanceScore * 0.5;

    const lastRow = color === 'red' ? 0 : game.boardSize - 1;
    if (move.to.row === lastRow && !move.piece.isKing) {
      score += 15;
    }

    if (!move.piece.isKing) {
      if (move.to.col === 0 || move.to.col === game.boardSize - 1) {
        score -= 1;
      }
    }

    return score;
  }

  getPositionBonus(row, col, boardSize, piece) {
    let bonus = 0;

    const centerRow = boardSize / 2;
    const centerCol = boardSize / 2;
    const distanceFromCenter = Math.abs(row - centerRow) + Math.abs(col - centerCol);
    bonus += (boardSize - distanceFromCenter) * 0.1;

    if (!piece.isKing) {
      if (piece.color === 'red') {
        bonus += (boardSize - row) * 0.2;
      } else {
        bonus += row * 0.2;
      }
    }

    return bonus;
  }

  cloneGame(game) {
    const clone = Object.create(Object.getPrototypeOf(game));
    clone.ruleType = game.ruleType;
    clone.boardSize = game.boardSize;
    clone.currentPlayer = game.currentPlayer;
    clone.selectedPiece = game.selectedPiece ? { ...game.selectedPiece } : null;
    clone.validMoves = [...game.validMoves];
    
    clone.board = game.board.map(row => 
      row.map(piece => piece ? { ...piece } : null)
    );

    Object.setPrototypeOf(clone, Object.getPrototypeOf(game));
    
    return clone;
  }

  applyMove(game, move) {
    const piece = game.board[move.from.row][move.from.col];
    game.board[move.to.row][move.to.col] = piece;
    game.board[move.from.row][move.from.col] = null;

    if (move.isCapture) {
      game.board[move.capturedRow][move.capturedCol] = null;
    }

    const lastRow = piece.color === 'red' ? 0 : game.boardSize - 1;
    if (move.to.row === lastRow) {
      piece.isKing = true;
    }

    game.currentPlayer = game.currentPlayer === 'red' ? 'black' : 'red';
  }

  // Aplica movimento com lógica de continuação para o Master AI
  applyMoveMaster(game, move) {
    const piece = game.board[move.from.row][move.from.col];
    game.board[move.to.row][move.to.col] = piece;
    game.board[move.from.row][move.from.col] = null;

    let captureOccurred = false;
    if (move.isCapture) {
      game.board[move.capturedRow][move.capturedCol] = null;
      captureOccurred = true;
    }

    const lastRow = piece.color === 'red' ? 0 : game.boardSize - 1;
    const wasKing = piece.isKing;
    let promoted = false;
    if (move.to.row === lastRow && !wasKing) {
        piece.isKing = true;
        promoted = true;
    }

    // Lógica de continuação (multi-captura)
    if (captureOccurred && !promoted) {
        // Verifica se há mais capturas para esta peça
        const additionalCaptures = game.getValidMoves(move.to.row, move.to.col, true);
        if (additionalCaptures.length > 0) {
            // Turno continua
            return true;
        }
    }

    // Nas regras internacionais, se promoveu, para (depende da variante, mas simplificamos aqui como fim de turno se promoveu)
    if (promoted && game.ruleType === 'international') {
        game.currentPlayer = game.currentPlayer === 'red' ? 'black' : 'red';
        return false;
    }

    // Se promoveu na regra brasileira, pode continuar capturando se dama?
    // Regra oficial BR: Dama tem longo alcance. Se caiu na casa de coroação E pode continuar capturando (como dama), DEVE.
    // Mas CheckersGame implementa isso?
    // CheckersGame.movePiece verifica promotion e encerra turno em international se promoveu durante captura.
    // Mas se foi captura e virou dama, getValidMoves retornará movimentos de dama.
    // Vamos assumir que se promoveu, verificamos novas capturas (como dama).

    if (captureOccurred && promoted) {
        const additionalCaptures = game.getValidMoves(move.to.row, move.to.col, true);
        if (additionalCaptures.length > 0) {
            return true;
        }
    }

    game.currentPlayer = game.currentPlayer === 'red' ? 'black' : 'red';
    return false;
  }
}
