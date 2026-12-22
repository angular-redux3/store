const js = require('@eslint/js');
const ts = require('@typescript-eslint/eslint-plugin');
const { defineConfig } = require('eslint/config');

module.exports = defineConfig({
    ignores: ['**/*.js', 'docs/*', 'src/specs/*', 'src/assets/*'],
}, {
    files: ['**/*.ts'],
    extends: [
        js.configs.recommended,
        ts.configs['flat/recommended'],
    ],
    "rules": {
        "@typescript-eslint/array-type": [
            "error",
            {
                "default": "array-simple"
            }
        ],
        "@typescript-eslint/consistent-type-imports": "error",
        "@typescript-eslint/no-unused-vars": [
            "error",
            {
                "argsIgnorePattern": "_"
            }
        ],
        "no-undef": "off",
        "no-redeclare": "off",
        "padded-blocks": "off",
        "no-unused-vars": "off",
        "no-dupe-class-members": "off",
        "newline-before-return": "error",
        "indent": [
            "error",
            4,
            {
                "SwitchCase": 1
            }
        ],
        "max-len": [
            "error",
            {
                "code": 180
            }
        ],
        "quotes": [
            "error",
            "single"
        ],
        "semi": [
            "error",
            "always"
        ],
        "linebreak-style": [
            "error",
            "windows"
        ],
        "array-bracket-spacing": [
            "error",
            "always",
            {
                "objectsInArrays": false,
                "arraysInArrays": false
            }
        ],
        "object-curly-spacing": [
            2,
            "always"
        ],
        "@typescript-eslint/no-explicit-any": "off",
        "@typescript-eslint/member-ordering": [
            "error",
            {
                "default": [
                    // Fields
                    "public-static-field",
                    "public-decorated-field",
                    "public-instance-field",
                    "protected-static-field",
                    "protected-decorated-field",
                    "protected-instance-field",
                    "private-static-field",
                    "private-decorated-field",
                    "private-instance-field",
                    // Constructors
                    "public-constructor",
                    "protected-constructor",
                    "private-constructor",
                    // Methods
                    "public-static-method",
                    "public-decorated-method",
                    "public-instance-method",
                    "protected-static-method",
                    "protected-decorated-method",
                    "protected-instance-method",
                    "private-static-method",
                    "private-decorated-method",
                    "private-instance-method"
                ]
            }
        ]
    }
});
