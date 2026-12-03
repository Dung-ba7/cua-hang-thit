package com.freshfood.model;

import java.time.LocalDateTime;


public class Users {
    private int UserId;
    private String email;
    private String password;
    private String fullName;
    private String phone;
    private String address;
    private int roleId;
    private boolean isActive;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private LocalDateTime lastLoginAt;
}
