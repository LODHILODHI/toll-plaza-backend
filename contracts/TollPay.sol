// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract TollPay {
    mapping(address => uint256) private balances;
    mapping(address => bool) public authorizedOperators;
    address public owner;

    event TollPaid(
        address indexed userWallet,
        string tagId,
        string plazaId,
        uint256 amount,
        uint256 timestamp
    );

    event WalletToppedUp(address indexed userWallet, uint256 amount);

    constructor() {
        owner = msg.sender;
    }

    modifier onlyOwnerOrOperator() {
        require(
            msg.sender == owner || authorizedOperators[msg.sender],
            "Not authorized"
        );
        _;
    }

    function topUp(address userWallet, uint256 amount)
        external
        onlyOwnerOrOperator
    {
        balances[userWallet] += amount;
        emit WalletToppedUp(userWallet, amount);
    }

    function getBalance(address userWallet)
        external
        view
        returns (uint256)
    {
        return balances[userWallet];
    }

    function chargeToll(
        address userWallet,
        string calldata tagId,
        string calldata plazaId,
        uint256 amount
    ) external onlyOwnerOrOperator {
        require(balances[userWallet] >= amount, "Insufficient balance");
        balances[userWallet] -= amount;
        emit TollPaid(userWallet, tagId, plazaId, amount, block.timestamp);
    }

    function authorizeOperator(address operator, bool status) external {
        require(msg.sender == owner, "Only owner");
        authorizedOperators[operator] = status;
    }
}
