import {
  createInitialState, executeMove, getAIMove, getPositionKey, getValidMoves,
  isInCheck, isLegalMove,
} from './ShogiLogic';
import { PieceType, Player, Piece, GameState, Move } from '../models/ShogiTypes';

function emptyBoard(): (Piece | null)[][] {
  return Array(9).fill(null).map(() => Array(9).fill(null));
}

// positionHistory を持たない旧保存データ相当の状態
function makeState(
  board: (Piece | null)[][],
  currentPlayer: Player = Player.Sente,
): GameState {
  return {
    board,
    currentPlayer,
    capturedPieces: { [Player.Sente]: [], [Player.Gote]: [] },
    moveHistory: [],
    isCheck: false,
    isCheckmate: false,
    isGameOver: false,
    winner: null,
  };
}

function move(
  fromRow: number, fromCol: number, toRow: number, toCol: number,
  type: PieceType, owner: Player,
): Move {
  return {
    from: { row: fromRow, col: fromCol },
    to: { row: toRow, col: toCol },
    piece: { type, owner },
  };
}

describe('終局判定（issue #21）', () => {
  test('王手でなくても合法手がなければ終局し、指した側の勝ちになる', () => {
    const board = emptyBoard();
    board[0][0] = { type: PieceType.King, owner: Player.Gote };
    board[8][8] = { type: PieceType.King, owner: Player.Sente };
    // 飛車が1段目（row=1）を押さえ、角が (0,1) を押さえる。王将自体には王手でない。
    board[1][8] = { type: PieceType.Rook, owner: Player.Sente };
    board[3][2] = { type: PieceType.Bishop, owner: Player.Sente };

    const state = makeState(board);
    const newState = executeMove(state, move(3, 2, 2, 3, PieceType.Bishop, Player.Sente));

    expect(newState.isCheck).toBe(false);
    expect(newState.isCheckmate).toBe(false);
    expect(newState.isGameOver).toBe(true);
    expect(newState.winner).toBe(Player.Sente);
    expect(newState.isDraw).toBe(false);
  });

  test('王将を取る手は合法手ではない（王手判定用の移動先には含まれる）', () => {
    const board = emptyBoard();
    board[4][4] = { type: PieceType.Rook, owner: Player.Sente };
    board[4][0] = { type: PieceType.King, owner: Player.Gote };
    board[8][8] = { type: PieceType.King, owner: Player.Sente };
    const rook: Piece = { type: PieceType.Rook, owner: Player.Sente };

    // getValidMoves は isInCheck のために王将のマスを返す
    expect(getValidMoves(board, { row: 4, col: 4 }, rook)
      .some(m => m.row === 4 && m.col === 0)).toBe(true);
    expect(isInCheck(board, Player.Gote)).toBe(true);
    // しかし合法手としては除外される（AI生成・UIフィルタ共通）
    expect(isLegalMove(board, { row: 4, col: 4 }, { row: 4, col: 0 }, rook)).toBe(false);
  });

  test('AIは王将を取る手を選ばない', () => {
    const board = emptyBoard();
    board[4][4] = { type: PieceType.Rook, owner: Player.Sente };
    board[4][0] = { type: PieceType.King, owner: Player.Gote };
    board[8][8] = { type: PieceType.King, owner: Player.Sente };

    const aiMove = getAIMove(makeState(board));
    expect(aiMove).not.toBeNull();
    expect(aiMove!.to).not.toEqual({ row: 4, col: 0 });
  });

  test('受け手列挙で王将を取る手が逃げ手に数えられない', () => {
    const board = emptyBoard();
    board[0][0] = { type: PieceType.King, owner: Player.Gote };
    board[2][2] = { type: PieceType.King, owner: Player.Sente };

    // 先手玉が (1,1) に寄ると後手玉は王手で、逃げ場は (0,1)/(1,0) とも先手玉の利き。
    // 残る「先手玉を取る手」は合法手ではないので詰みになる。
    const newState = executeMove(
      makeState(board),
      move(2, 2, 1, 1, PieceType.King, Player.Sente),
    );
    expect(newState.isCheck).toBe(true);
    expect(newState.isCheckmate).toBe(true);
    expect(newState.isGameOver).toBe(true);
    expect(newState.winner).toBe(Player.Sente);
  });

  test('王将を取る手を渡されても持ち駒に入らない', () => {
    const board = emptyBoard();
    board[4][4] = { type: PieceType.Rook, owner: Player.Sente };
    board[4][0] = { type: PieceType.King, owner: Player.Gote };
    board[8][8] = { type: PieceType.King, owner: Player.Sente };

    const newState = executeMove(
      makeState(board),
      move(4, 4, 4, 0, PieceType.Rook, Player.Sente),
    );
    expect(newState.capturedPieces[Player.Sente]).not.toContain(PieceType.King);
  });
});

describe('千日手（issue #22）', () => {
  test('初期状態は局面履歴を持つ', () => {
    const state = createInitialState();
    expect(state.positionHistory).toHaveLength(1);
    expect(state.isDraw).toBe(false);
  });

  test('局面キーは持ち駒の順序によらず、手番と持ち駒で変わる', () => {
    const board = emptyBoard();
    board[8][4] = { type: PieceType.King, owner: Player.Sente };
    board[0][4] = { type: PieceType.King, owner: Player.Gote };
    const handA = {
      [Player.Sente]: [PieceType.Pawn, PieceType.Gold],
      [Player.Gote]: [],
    };
    const handB = {
      [Player.Sente]: [PieceType.Gold, PieceType.Pawn],
      [Player.Gote]: [],
    };
    expect(getPositionKey(board, handA, Player.Sente))
      .toBe(getPositionKey(board, handB, Player.Sente));
    expect(getPositionKey(board, handA, Player.Sente))
      .not.toBe(getPositionKey(board, handA, Player.Gote));
    expect(getPositionKey(board, handA, Player.Sente))
      .not.toBe(getPositionKey(board, { [Player.Sente]: [], [Player.Gote]: [] }, Player.Sente));
  });

  test('同一局面が4回現れたら引き分けになる（旧保存データ相当の履歴なし状態からでも）', () => {
    const board = emptyBoard();
    board[8][4] = { type: PieceType.King, owner: Player.Sente };
    board[0][4] = { type: PieceType.King, owner: Player.Gote };
    board[8][3] = { type: PieceType.Gold, owner: Player.Sente };
    board[0][3] = { type: PieceType.Gold, owner: Player.Gote };

    // 4手で初期局面（先手番）に戻る往復を繰り返す
    const cycle: Move[] = [
      move(8, 3, 7, 3, PieceType.Gold, Player.Sente),
      move(0, 3, 1, 3, PieceType.Gold, Player.Gote),
      move(7, 3, 8, 3, PieceType.Gold, Player.Sente),
      move(1, 3, 0, 3, PieceType.Gold, Player.Gote),
    ];

    let state = makeState(board);
    for (let i = 0; i < 2; i += 1) {
      for (const m of cycle) state = executeMove(state, m);
    }
    // 初期局面は3回目。まだ終局しない
    expect(state.isGameOver).toBe(false);

    for (const m of cycle) state = executeMove(state, m);
    // 4回目で千日手
    expect(state.isGameOver).toBe(true);
    expect(state.isDraw).toBe(true);
    expect(state.winner).toBeNull();
    expect(state.isCheckmate).toBe(false);
    // 終局後はAIも指さない
    expect(getAIMove(state)).toBeNull();
  });

  test('連続王手の千日手は王手をかけ続けた側の負けになる', () => {
    const board = emptyBoard();
    board[0][4] = { type: PieceType.King, owner: Player.Gote };
    board[1][3] = { type: PieceType.Rook, owner: Player.Sente };
    board[8][0] = { type: PieceType.King, owner: Player.Sente };

    // 先手は毎手王手、後手玉は (0,4)<->(0,3) を往復するだけ
    const cycle: Move[] = [
      move(1, 3, 1, 4, PieceType.Rook, Player.Sente), // 王手
      move(0, 4, 0, 3, PieceType.King, Player.Gote),
      move(1, 4, 1, 3, PieceType.Rook, Player.Sente), // 王手
      move(0, 3, 0, 4, PieceType.King, Player.Gote),
    ];

    let state = makeState(board);
    for (let i = 0; i < 2; i += 1) {
      for (const m of cycle) state = executeMove(state, m);
    }
    expect(state.isGameOver).toBe(false);

    for (const m of cycle) state = executeMove(state, m);
    expect(state.isGameOver).toBe(true);
    expect(state.isDraw).toBe(false);
    expect(state.winner).toBe(Player.Gote);
  });
});
