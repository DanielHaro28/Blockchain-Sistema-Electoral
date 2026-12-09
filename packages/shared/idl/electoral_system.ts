/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/electoral_system.json`.
 */
export type ElectoralSystem = {
  "address": "5PQEtmQjB2uEuejUcndbHiL1Zo1CmfTSyxRHNBxtePWJ",
  "metadata": {
    "name": "electoralSystem",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Sistema de Votacion Electoral sobre Solana con Gobernanza Multifirma"
  },
  "instructions": [
    {
      "name": "approveProposal",
      "docs": [
        "Records a council member's approval on a pending proposal."
      ],
      "discriminator": [
        136,
        108,
        102,
        85,
        98,
        114,
        7,
        147
      ],
      "accounts": [
        {
          "name": "approver",
          "signer": true
        },
        {
          "name": "multisig",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  117,
                  108,
                  116,
                  105,
                  115,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "proposal",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  112,
                  111,
                  115,
                  97,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "proposal.id",
                "account": "proposal"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "castVote",
      "docs": [
        "Casts a gasless vote (paid by Fee Payer) with atomic window, Merkle, and VoteReceipt PDA checks."
      ],
      "discriminator": [
        20,
        212,
        15,
        189,
        69,
        180,
        69,
        151
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "election",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  108,
                  101,
                  99,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "arg",
                "path": "electionId"
              }
            ]
          }
        },
        {
          "name": "candidate",
          "writable": true
        },
        {
          "name": "voteReceipt",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  111,
                  116,
                  101
                ]
              },
              {
                "kind": "arg",
                "path": "electionId"
              },
              {
                "kind": "arg",
                "path": "voterHash"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "electionId",
          "type": "u64"
        },
        {
          "name": "candidateId",
          "type": "u8"
        },
        {
          "name": "voterHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "merkleProof",
          "type": {
            "vec": {
              "array": [
                "u8",
                32
              ]
            }
          }
        }
      ]
    },
    {
      "name": "createProposal",
      "docs": [
        "Creates a new governance proposal with 1 initial approval from the proposer."
      ],
      "discriminator": [
        132,
        116,
        68,
        174,
        216,
        160,
        198,
        22
      ],
      "accounts": [
        {
          "name": "proposer",
          "writable": true,
          "signer": true
        },
        {
          "name": "multisig",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  117,
                  108,
                  116,
                  105,
                  115,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "proposal",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  112,
                  111,
                  115,
                  97,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "multisig.proposalCount",
                "account": "multisigConfig"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "action",
          "type": {
            "defined": {
              "name": "proposalAction"
            }
          }
        },
        {
          "name": "payload",
          "type": {
            "defined": {
              "name": "proposalPayload"
            }
          }
        },
        {
          "name": "expiresAt",
          "type": "i64"
        }
      ]
    },
    {
      "name": "executeCreateElection",
      "docs": [
        "Executes an approved CreateAndOpenElection proposal, initializing Election and Candidate PDAs."
      ],
      "discriminator": [
        119,
        36,
        70,
        134,
        71,
        222,
        44,
        145
      ],
      "accounts": [
        {
          "name": "executor",
          "writable": true,
          "signer": true
        },
        {
          "name": "multisig",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  117,
                  108,
                  116,
                  105,
                  115,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "proposal",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  112,
                  111,
                  115,
                  97,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "proposal.id",
                "account": "proposal"
              }
            ]
          }
        },
        {
          "name": "election",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  108,
                  101,
                  99,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "arg",
                "path": "electionId"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "electionId",
          "type": "u64"
        }
      ]
    },
    {
      "name": "executeFinalizeElection",
      "docs": [
        "Executes an approved FinalizeElection proposal, sealing the election results."
      ],
      "discriminator": [
        237,
        124,
        36,
        18,
        182,
        88,
        21,
        73
      ],
      "accounts": [
        {
          "name": "executor",
          "signer": true
        },
        {
          "name": "multisig",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  117,
                  108,
                  116,
                  105,
                  115,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "proposal",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  112,
                  111,
                  115,
                  97,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "proposal.id",
                "account": "proposal"
              }
            ]
          }
        },
        {
          "name": "election",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  108,
                  101,
                  99,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "arg",
                "path": "electionId"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "electionId",
          "type": "u64"
        }
      ]
    },
    {
      "name": "executePauseElection",
      "docs": [
        "Executes an approved PauseElection proposal."
      ],
      "discriminator": [
        7,
        235,
        19,
        146,
        228,
        169,
        198,
        32
      ],
      "accounts": [
        {
          "name": "executor",
          "signer": true
        },
        {
          "name": "multisig",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  117,
                  108,
                  116,
                  105,
                  115,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "proposal",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  112,
                  111,
                  115,
                  97,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "proposal.id",
                "account": "proposal"
              }
            ]
          }
        },
        {
          "name": "election",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  108,
                  101,
                  99,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "arg",
                "path": "electionId"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "electionId",
          "type": "u64"
        }
      ]
    },
    {
      "name": "executeUpdateMembers",
      "docs": [
        "Executes an approved UpdateMembers proposal to rotate council signers or threshold."
      ],
      "discriminator": [
        125,
        76,
        73,
        16,
        163,
        111,
        5,
        59
      ],
      "accounts": [
        {
          "name": "executor",
          "signer": true
        },
        {
          "name": "multisig",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  117,
                  108,
                  116,
                  105,
                  115,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "proposal",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  112,
                  111,
                  115,
                  97,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "proposal.id",
                "account": "proposal"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "initializeMultisig",
      "docs": [
        "Initializes the M-of-N multisig council configuration."
      ],
      "discriminator": [
        220,
        130,
        117,
        21,
        27,
        227,
        78,
        213
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "multisig",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  117,
                  108,
                  116,
                  105,
                  115,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "members",
          "type": {
            "vec": "pubkey"
          }
        },
        {
          "name": "threshold",
          "type": "u8"
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "candidate",
      "discriminator": [
        86,
        69,
        250,
        96,
        193,
        10,
        222,
        123
      ]
    },
    {
      "name": "election",
      "discriminator": [
        68,
        191,
        164,
        85,
        35,
        105,
        152,
        202
      ]
    },
    {
      "name": "multisigConfig",
      "discriminator": [
        44,
        62,
        172,
        225,
        246,
        3,
        178,
        33
      ]
    },
    {
      "name": "proposal",
      "discriminator": [
        26,
        94,
        189,
        187,
        116,
        136,
        53,
        33
      ]
    },
    {
      "name": "voteReceipt",
      "discriminator": [
        104,
        20,
        204,
        252,
        45,
        84,
        37,
        195
      ]
    }
  ],
  "events": [
    {
      "name": "electionFinalized",
      "discriminator": [
        157,
        190,
        148,
        125,
        38,
        106,
        119,
        253
      ]
    },
    {
      "name": "electionOpened",
      "discriminator": [
        252,
        246,
        240,
        114,
        173,
        81,
        56,
        99
      ]
    },
    {
      "name": "electionPaused",
      "discriminator": [
        27,
        232,
        22,
        189,
        185,
        106,
        139,
        117
      ]
    },
    {
      "name": "multisigInitialized",
      "discriminator": [
        241,
        144,
        246,
        160,
        145,
        47,
        157,
        212
      ]
    },
    {
      "name": "multisigMembersUpdated",
      "discriminator": [
        189,
        199,
        158,
        24,
        157,
        230,
        72,
        132
      ]
    },
    {
      "name": "proposalApproved",
      "discriminator": [
        70,
        49,
        155,
        228,
        157,
        43,
        88,
        49
      ]
    },
    {
      "name": "proposalCreated",
      "discriminator": [
        186,
        8,
        160,
        108,
        81,
        13,
        51,
        206
      ]
    },
    {
      "name": "voteCast",
      "discriminator": [
        39,
        53,
        195,
        104,
        188,
        17,
        225,
        213
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "unauthorizedSigner",
      "msg": "Signer is not an authorized member of the multisig council"
    },
    {
      "code": 6001,
      "name": "invalidOrDuplicateApproval",
      "msg": "Approval is invalid or the signer has already approved this proposal"
    },
    {
      "code": 6002,
      "name": "proposalExpired",
      "msg": "Proposal has expired"
    },
    {
      "code": 6003,
      "name": "electionNotActive",
      "msg": "Election is not active or is outside its voting window"
    },
    {
      "code": 6004,
      "name": "invalidMerkleProof",
      "msg": "Invalid Merkle proof for voter eligibility"
    },
    {
      "code": 6005,
      "name": "alreadyVoted",
      "msg": "Voter has already cast a vote in this election"
    },
    {
      "code": 6006,
      "name": "invalidMultisigConfig",
      "msg": "Invalid multisig configuration: check member count, duplicates, and threshold"
    },
    {
      "code": 6007,
      "name": "proposalNotPending",
      "msg": "Proposal is not in Pending status"
    },
    {
      "code": 6008,
      "name": "proposalNotApproved",
      "msg": "Proposal is not in Approved status"
    },
    {
      "code": 6009,
      "name": "proposalActionMismatch",
      "msg": "Proposal action does not match the provided payload"
    },
    {
      "code": 6010,
      "name": "invalidProposalParams",
      "msg": "Invalid proposal parameters"
    },
    {
      "code": 6011,
      "name": "arithmeticOverflow",
      "msg": "Arithmetic overflow"
    }
  ],
  "types": [
    {
      "name": "candidate",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "electionId",
            "type": "u64"
          },
          {
            "name": "candidateId",
            "type": "u8"
          },
          {
            "name": "name",
            "type": "string"
          },
          {
            "name": "votes",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "election",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "id",
            "type": "u64"
          },
          {
            "name": "title",
            "type": "string"
          },
          {
            "name": "startTs",
            "type": "i64"
          },
          {
            "name": "endTs",
            "type": "i64"
          },
          {
            "name": "merkleRoot",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "electionStatus"
              }
            }
          },
          {
            "name": "candidateCount",
            "type": "u8"
          },
          {
            "name": "totalVotes",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "electionFinalized",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "proposalId",
            "type": "u64"
          },
          {
            "name": "electionId",
            "type": "u64"
          },
          {
            "name": "totalVotes",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "electionOpened",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "proposalId",
            "type": "u64"
          },
          {
            "name": "electionId",
            "type": "u64"
          },
          {
            "name": "title",
            "type": "string"
          },
          {
            "name": "startTs",
            "type": "i64"
          },
          {
            "name": "endTs",
            "type": "i64"
          },
          {
            "name": "merkleRoot",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "candidateCount",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "electionPaused",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "proposalId",
            "type": "u64"
          },
          {
            "name": "electionId",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "electionStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "active"
          },
          {
            "name": "paused"
          },
          {
            "name": "finalized"
          }
        ]
      }
    },
    {
      "name": "multisigConfig",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "members",
            "type": {
              "vec": "pubkey"
            }
          },
          {
            "name": "threshold",
            "type": "u8"
          },
          {
            "name": "proposalCount",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "multisigInitialized",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "members",
            "type": {
              "vec": "pubkey"
            }
          },
          {
            "name": "threshold",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "multisigMembersUpdated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "proposalId",
            "type": "u64"
          },
          {
            "name": "members",
            "type": {
              "vec": "pubkey"
            }
          },
          {
            "name": "threshold",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "proposal",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "id",
            "type": "u64"
          },
          {
            "name": "proposer",
            "type": "pubkey"
          },
          {
            "name": "action",
            "type": {
              "defined": {
                "name": "proposalAction"
              }
            }
          },
          {
            "name": "approvals",
            "type": {
              "vec": "pubkey"
            }
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "proposalStatus"
              }
            }
          },
          {
            "name": "expiresAt",
            "type": "i64"
          },
          {
            "name": "payload",
            "type": {
              "defined": {
                "name": "proposalPayload"
              }
            }
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "proposalAction",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "createAndOpenElection"
          },
          {
            "name": "finalizeElection"
          },
          {
            "name": "pauseElection"
          },
          {
            "name": "updateMembers"
          }
        ]
      }
    },
    {
      "name": "proposalApproved",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "proposalId",
            "type": "u64"
          },
          {
            "name": "approver",
            "type": "pubkey"
          },
          {
            "name": "approvalsCount",
            "type": "u8"
          },
          {
            "name": "threshold",
            "type": "u8"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "proposalStatus"
              }
            }
          }
        ]
      }
    },
    {
      "name": "proposalCreated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "proposalId",
            "type": "u64"
          },
          {
            "name": "proposer",
            "type": "pubkey"
          },
          {
            "name": "action",
            "type": {
              "defined": {
                "name": "proposalAction"
              }
            }
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "proposalStatus"
              }
            }
          },
          {
            "name": "expiresAt",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "proposalPayload",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "createAndOpenElection",
            "fields": [
              {
                "name": "electionId",
                "type": "u64"
              },
              {
                "name": "title",
                "type": "string"
              },
              {
                "name": "startTs",
                "type": "i64"
              },
              {
                "name": "endTs",
                "type": "i64"
              },
              {
                "name": "merkleRoot",
                "type": {
                  "array": [
                    "u8",
                    32
                  ]
                }
              },
              {
                "name": "candidates",
                "type": {
                  "vec": "string"
                }
              }
            ]
          },
          {
            "name": "finalizeElection",
            "fields": [
              {
                "name": "electionId",
                "type": "u64"
              }
            ]
          },
          {
            "name": "pauseElection",
            "fields": [
              {
                "name": "electionId",
                "type": "u64"
              }
            ]
          },
          {
            "name": "updateMembers",
            "fields": [
              {
                "name": "newMembers",
                "type": {
                  "vec": "pubkey"
                }
              },
              {
                "name": "newThreshold",
                "type": "u8"
              }
            ]
          }
        ]
      }
    },
    {
      "name": "proposalStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "pending"
          },
          {
            "name": "approved"
          },
          {
            "name": "executed"
          },
          {
            "name": "expired"
          }
        ]
      }
    },
    {
      "name": "voteCast",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "electionId",
            "type": "u64"
          },
          {
            "name": "candidateId",
            "type": "u8"
          },
          {
            "name": "voterHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "votedAt",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "voteReceipt",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "electionId",
            "type": "u64"
          },
          {
            "name": "voterHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "votedAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    }
  ]
};
