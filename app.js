// =======================
// КОНФИГУРАЦИЯ КОНТРАКТА
// =======================
// ⚠️ ВАЖНО: Замените эти значения после деплоя контракта!
const CONTRACT_ADDRESS = "0x0263Ff893443Be5E864c619e8d34300a0057e965"; // Вставь адрес контракта после деплоя

const CONTRACT_ABI = [
    "function play(uint8 playerChoice) external payable returns (uint8, string memory)",
    "function getContractBalance() external view returns (uint256)",
    "function MIN_BET() external view returns (uint256)",
    "event GamePlayed(address indexed player, uint8 playerChoice, uint8 computerChoice, string result, uint256 amount)"
];

// =======================
// ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ
// =======================
let userScore = 0;
let computerScore = 0;
let provider;
let signer;
let contract;
let userAddress;

// Элементы DOM
const userScore_span = document.getElementById('user-score');
const computerScore_span = document.getElementById('computer-score');
const result_p = document.querySelector('.result > p');
const rock_div = document.getElementById('r');
const paper_div = document.getElementById('p');
const scissors_div = document.getElementById('s');
const connectBtn = document.getElementById('connectBtn');
const walletAddress_p = document.getElementById('walletAddress');
const balance_p = document.getElementById('balance');
const actionMsg_p = document.getElementById('action-msg');
const loading_div = document.getElementById('loading');

// =======================
// ФУНКЦИИ КОНВЕРТАЦИИ
// =======================
function convertToWord(choice) {
    const choices = ['Rock', 'Paper', 'Scissors'];
    return choices[choice] || 'Unknown';
}

function choiceToNumber(letter) {
    if (letter === 'r') return 0; // Rock
    if (letter === 'p') return 1; // Paper
    if (letter === 's') return 2; // Scissors
}

// =======================
// WEB3 ФУНКЦИИ
// =======================
async function connectWallet() {
    try {
        // Проверяем наличие MetaMask
        if (typeof window.ethereum === 'undefined') {
            alert('Please install MetaMask to play this game!');
            return;
        }

        // Запрашиваем подключение
        await window.ethereum.request({ method: 'eth_requestAccounts' });
        
        // Инициализируем provider и signer
        provider = new ethers.providers.Web3Provider(window.ethereum);
        signer = provider.getSigner();
        userAddress = await signer.getAddress();

        // Проверяем сеть (BSC Testnet = chainId 97)
        const network = await provider.getNetwork();
        if (network.chainId !== 97) {
            alert('Please switch to BSC Testnet in MetaMask!');
            return;
        }

        // Инициализируем контракт
        contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);

        // Обновляем UI
        connectBtn.textContent = 'Connected ✓';
        connectBtn.disabled = true;
        walletAddress_p.textContent = `Address: ${userAddress.slice(0, 6)}...${userAddress.slice(-4)}`;
        
        await updateBalance();
        
        actionMsg_p.textContent = 'Make your move! (0.0001 tBNB per game)';
        enableChoices();

        console.log('Wallet connected:', userAddress);
    } catch (error) {
        console.error('Connection error:', error);
        alert('Failed to connect wallet: ' + error.message);
    }
}

async function updateBalance() {
    try {
        const balance = await provider.getBalance(userAddress);
        const balanceInBNB = ethers.utils.formatEther(balance);
        balance_p.textContent = `Balance: ${parseFloat(balanceInBNB).toFixed(4)} tBNB`;
    } catch (error) {
        console.error('Error fetching balance:', error);
    }
}

// =======================
// ИГРОВАЯ ЛОГИКА
// =======================
async function game(userChoice) {
    if (!contract) {
        alert('Please connect your wallet first!');
        return;
    }

    try {
        // Отключаем кнопки выбора
        disableChoices();
        
        // Показываем индикатор загрузки
        showLoading(true);
        result_p.textContent = 'Waiting for MetaMask confirmation...';

        // Отправляем транзакцию
        const playerChoice = choiceToNumber(userChoice);
        const betAmount = ethers.utils.parseEther("0.0001"); // 0.0001 tBNB
        
        console.log('Sending transaction...');
        const tx = await contract.play(playerChoice, { value: betAmount });
        
        result_p.textContent = 'Transaction sent! Mining block...';
        console.log('Transaction hash:', tx.hash);

        // Ждем подтверждения транзакции
        const receipt = await tx.wait();
        console.log('Transaction confirmed:', receipt);

        // Парсим события из receipt
        const gameEvent = receipt.events?.find(e => e.event === 'GamePlayed');
        
        if (gameEvent) {
            const computerChoice = gameEvent.args.computerChoice;
            const result = gameEvent.args.result;
            
            // Обновляем UI
            displayResult(userChoice, computerChoice, result);
            updateScore(result);
            await updateBalance();
        }

        showLoading(false);
        enableChoices();

    } catch (error) {
        console.error('Game error:', error);
        showLoading(false);
        enableChoices();
        
        if (error.code === 4001) {
            result_p.textContent = 'Transaction rejected by user';
        } else if (error.code === 'INSUFFICIENT_FUNDS') {
            result_p.textContent = 'Insufficient funds! Get tBNB from faucet';
        } else {
            result_p.textContent = 'Transaction failed: ' + error.message;
        }
    }
}

function displayResult(userChoice, computerChoice, result) {
    const userWord = convertToWord(choiceToNumber(userChoice));
    const compWord = convertToWord(computerChoice);
    
    const smallUserWord = "user".fontsize(3).sub();
    const smallCompWord = "comp".fontsize(3).sub();

    if (result === 'win') {
        result_p.innerHTML = `${userWord}${smallUserWord} beats ${compWord}${smallCompWord}. You win! 🎉`;
        result_p.className = 'win-effect';
    } else if (result === 'lose') {
        result_p.innerHTML = `${userWord}${smallUserWord} loses to ${compWord}${smallCompWord}. You lost... 😢`;
        result_p.className = 'lose-effect';
    } else {
        result_p.innerHTML = `${userWord}${smallUserWord} equals ${compWord}${smallCompWord}. It's a draw 🤝`;
        result_p.className = '';
    }
}

function updateScore(result) {
    if (result === 'win') {
        userScore++;
        userScore_span.innerHTML = userScore;
    } else if (result === 'lose') {
        computerScore++;
        computerScore_span.innerHTML = computerScore;
    }
}

// =======================
// UI HELPERS
// =======================
function showLoading(show) {
    loading_div.style.display = show ? 'flex' : 'none';
}

function disableChoices() {
    rock_div.classList.add('disabled');
    paper_div.classList.add('disabled');
    scissors_div.classList.add('disabled');
}

function enableChoices() {
    rock_div.classList.remove('disabled');
    paper_div.classList.remove('disabled');
    scissors_div.classList.remove('disabled');
}

// =======================
// ИНИЦИАЛИЗАЦИЯ
// =======================
function main() {
    // Подключение кошелька
    connectBtn.addEventListener('click', connectWallet);

    // Обработчики выбора
    rock_div.addEventListener('click', function() {
        game('r');
    });

    paper_div.addEventListener('click', function() {
        game('p');
    });

    scissors_div.addEventListener('click', function() {
        game('s');
    });

    // Отключаем выбор до подключения кошелька
    disableChoices();

    // Слушаем изменения аккаунта
    if (window.ethereum) {
        window.ethereum.on('accountsChanged', function(accounts) {
            if (accounts.length === 0) {
                console.log('Wallet disconnected');
                location.reload();
            } else {
                connectWallet();
            }
        });

        window.ethereum.on('chainChanged', function() {
            location.reload();
        });
    }
}

main();