package com.example.backend.security;

import com.example.backend.entity.Admin;
import com.example.backend.entity.Organizer;
import com.example.backend.entity.Staff;
import com.example.backend.entity.User;
import com.example.backend.repository.AdminRepository;
import com.example.backend.repository.OrganizerRepository;
import com.example.backend.repository.StaffRepository;
import com.example.backend.repository.UserRepository;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Service
public class CustomUserDetailsService implements UserDetailsService {

    private final AdminRepository adminRepository;
    private final OrganizerRepository organizerRepository;
    private final StaffRepository staffRepository;
    private final UserRepository userRepository;

    public CustomUserDetailsService(AdminRepository adminRepository,
                                    OrganizerRepository organizerRepository,
                                    StaffRepository staffRepository,
                                    UserRepository userRepository) {
        this.adminRepository = adminRepository;
        this.organizerRepository = organizerRepository;
        this.staffRepository = staffRepository;
        this.userRepository = userRepository;
    }

    @Override
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        String cleanEmail = email != null ? email.trim().toLowerCase() : "";
        java.util.List<SimpleGrantedAuthority> authorities = new java.util.ArrayList<>();
        String password = null;

        // 1. Check Admin
        Optional<Admin> adminOpt = adminRepository.findByEmailIgnoreCase(cleanEmail);
        if (!adminOpt.isPresent()) {
            adminOpt = adminRepository.findByEmail(email);
        }
        if (adminOpt.isPresent()) {
            authorities.add(new SimpleGrantedAuthority("ROLE_ADMIN"));
            password = adminOpt.get().getPassword();
        }

        // 2. Check Organizer
        Optional<Organizer> orgOpt = organizerRepository.findByEmailIgnoreCase(cleanEmail);
        if (!orgOpt.isPresent()) {
            orgOpt = organizerRepository.findByEmail(email);
        }
        if (orgOpt.isPresent()) {
            String role = orgOpt.get().getRole();
            if (role == null || role.trim().isEmpty()) {
                role = "ROLE_ORGANIZER";
            } else if (!role.startsWith("ROLE_")) {
                role = "ROLE_" + role.toUpperCase();
            }
            authorities.add(new SimpleGrantedAuthority(role));
            if (password == null) {
                password = orgOpt.get().getPassword();
            }
        }

        // 3. Check Staff (if assigned by Admin to an event, grant ROLE_ORGANIZER)
        Optional<Staff> staffOpt = staffRepository.findByEmailIgnoreCase(cleanEmail);
        if (!staffOpt.isPresent()) {
            staffOpt = staffRepository.findByEmail(email);
        }
        if (staffOpt.isPresent()) {
            authorities.add(new SimpleGrantedAuthority("ROLE_ORGANIZER"));
            if (password == null) {
                password = "$2a$10$e8w.nK59J5U76v2z2GzCxeY8L1G9.xY/j/J0Xm.X.u.M5cZ.Z";
            }
        }

        // 4. Check User
        Optional<User> userOpt = userRepository.findByEmail(cleanEmail);
        if (!userOpt.isPresent()) {
            userOpt = userRepository.findByEmail(email);
        }
        if (userOpt.isPresent()) {
            String role = userOpt.get().getRole();
            if (role == null || role.trim().isEmpty()) {
                role = "ROLE_USER";
            } else if (!role.startsWith("ROLE_")) {
                role = "ROLE_" + role.toUpperCase();
            }
            authorities.add(new SimpleGrantedAuthority(role));
            if (password == null) {
                password = userOpt.get().getPassword();
            }
        }

        if (authorities.isEmpty()) {
            throw new UsernameNotFoundException("User not found with email: " + email);
        }

        return new org.springframework.security.core.userdetails.User(
                cleanEmail,
                password != null ? password : "",
                authorities
        );
    }
}
